//! Compile catalogs ahead of time for hosts that run without a bundler.
//!
//! `--target rust` compiles data-only language updates against an exported
//! application contract. `--target js` renders the configured PO catalogs as
//! parser-free JavaScript modules, one per locale, for unbundled Node code
//! that uses runtime macros (ADR-006).

use std::collections::btree_map::Entry;
use std::collections::{BTreeMap, BTreeSet};
use std::ffi::{OsStr, OsString};
use std::path::{Component, Path, PathBuf};

use clap::{Args, ValueEnum};
use palamedes::{
    CatalogArtifactDiagnosticSeverity, CatalogArtifactSourceKey, CatalogDiagnosticSeverity,
    ContainedDir, FallbackLocales, RouteManifestRequest, SharedCatalogSet, compile_route_manifest,
    is_valid_locale, render_catalog_module, split_relative_catalog_path,
};
use palamedes_build::{CatalogBuilder, CatalogContract, CatalogUpdate, MissingTranslation};
use serde::Serialize;

use crate::command::{Command, Context, VersionedJson, render_json};
use crate::config::LoadedConfig;
use crate::error::CliError;

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
enum CompileTarget {
    Rust,
    Js,
}

/// Version of the `pmds catalog compile --json` document shape (`schemaVersion`).
const COMPILE_JSON_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Args)]
pub struct CompileOptions {
    #[arg(long, help = tr!("Compiled catalog target."))]
    target: CompileTarget,
    #[arg(short, long, help = tr!("Path to a Palamedes config file."))]
    config: Option<PathBuf>,
    #[arg(long, required_if_eq("target", "rust"), help = tr!("Directory containing source and target PO catalogs."))]
    catalog_dir: Option<PathBuf>,
    #[arg(long, required_if_eq("target", "rust"), help = tr!("Exported Rust application schema."))]
    schema: Option<PathBuf>,
    #[arg(long, required_if_eq("target", "rust"), help = tr!("Output locale; repeat for multiple languages."))]
    locale: Vec<String>,
    #[arg(long, help = tr!("Directory for compiled language files."))]
    output: PathBuf,
    #[arg(long, help = tr!("Output file for the compiled route manifest module (JavaScript target only)."))]
    routes_out: Option<PathBuf>,
    #[arg(long, help = tr!("Fallback locale; repeat in resolution order."))]
    fallback_locale: Vec<String>,
    #[arg(long, help = tr!("Reject missing or fuzzy translations instead of compiling a fallback."))]
    fail_on_missing: bool,
    #[arg(long, help = tr!("Write the compilation result as JSON."))]
    json: bool,
}

/// The compilation result, rendered as text or as the `--json` document.
///
/// Compilation failures are reported as `diagnostics` instead of an early
/// error, so `--json` callers receive them in the same document. No module or
/// language file is written while any diagnostic exists.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompileReport {
    #[serde(flatten)]
    update: CatalogUpdate,
    #[serde(skip_serializing_if = "Option::is_none")]
    route_manifest: Option<PathBuf>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    diagnostics: Vec<CompileDiagnostic>,
}

/// One catalog failure, shaped like the catalog audit diagnostics.
///
/// The JavaScript target always knows the catalog and both locales. A Rust
/// target failure carries only what its build error names, so those fields
/// are omitted when the error does not identify them.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CompileDiagnostic {
    severity: CatalogArtifactDiagnosticSeverity,
    code: String,
    message: String,
    /// The catalog file that holds the failing message.
    #[serde(skip_serializing_if = "Option::is_none")]
    catalog_path: Option<String>,
    /// The locale of that catalog, which differs from `requested_locale` when
    /// the message was reached through a fallback.
    #[serde(skip_serializing_if = "Option::is_none")]
    locale: Option<String>,
    /// The locale whose module was being compiled.
    #[serde(skip_serializing_if = "Option::is_none")]
    requested_locale: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    source_key: Option<CatalogArtifactSourceKey>,
    /// For `compile.conflicting_message`, the catalog that compiled the same
    /// runtime ID differently first.
    #[serde(skip_serializing_if = "Option::is_none")]
    conflicting_catalog_path: Option<String>,
}

const MISSING_TRANSLATION: &str = "compile.missing_translation";
const CONFLICTING_MESSAGE: &str = "compile.conflicting_message";
const INVALID_CATALOG: &str = "compile.invalid_catalog";
const INVALID_LOCALE: &str = "compile.invalid_locale";
const INVALID_SCHEMA: &str = "compile.invalid_schema";
const CONTRACT_MISMATCH: &str = "compile.contract_mismatch";
const UNSUPPORTED_MESSAGE: &str = "compile.unsupported_message";
const PLACEHOLDER_MISMATCH: &str = "compile.placeholder_mismatch";
const PLURAL_ARGUMENT: &str = "compile.plural_argument";
const IO_ERROR: &str = "compile.io_error";
const COMPILE_FAILED: &str = "compile.failed";

impl Command for CompileOptions {
    type Output = CompileReport;

    fn run(&self, context: &Context) -> Result<Self::Output, CliError> {
        let cwd = context.cwd()?;
        match self.target {
            CompileTarget::Rust => {
                if self.routes_out.is_some() {
                    return Err(CliError::CatalogCompilation {
                        message: "--routes-out is only supported with --target js.".to_owned(),
                    });
                }
                Ok(match self.compile_rust(&cwd) {
                    Ok(update) => CompileReport {
                        update,
                        route_manifest: None,
                        diagnostics: Vec::new(),
                    },
                    // A failed update writes nothing, so the document reports no
                    // catalogs and the one error that stopped the build.
                    Err(error) => CompileReport {
                        update: CatalogUpdate {
                            catalogs: Vec::new(),
                            missing: Vec::new(),
                        },
                        route_manifest: None,
                        diagnostics: vec![rust_diagnostic(&error, &self.rust_catalog_dir(&cwd))],
                    },
                })
            }
            CompileTarget::Js => {
                let config = context.load_config(self.config.as_deref())?;
                let routes_out = self.routes_out.as_ref().map(|path| cwd.join(path));
                compile_js(
                    &config,
                    &self.locale,
                    &self.fallback_locale,
                    self.fail_on_missing,
                    &cwd.join(&self.output),
                    routes_out.as_deref(),
                )
                .map_err(|message| CliError::JsCatalogCompilation { message })
            }
        }
    }

    fn render(&self, output: &Self::Output) -> Result<(), CliError> {
        if self.json {
            return render_json(&VersionedJson::new(COMPILE_JSON_SCHEMA_VERSION, output));
        }
        // The verdict reports the diagnostics; nothing was compiled.
        if !output.diagnostics.is_empty() {
            return Ok(());
        }
        let count = output.update.catalogs.len();
        let summary = match self.target {
            CompileTarget::Rust => tr!(
                "{count, plural, one {Compiled # Rust language catalog.} other {Compiled # Rust language catalogs.}}",
                count = count
            ),
            CompileTarget::Js => tr!(
                "{count, plural, one {Compiled # JavaScript catalog module.} other {Compiled # JavaScript catalog modules.}}",
                count = count
            ),
        };
        println!("{summary}");
        for missing in &output.update.missing {
            let message = match &missing.context {
                Some(context) => format!("{:?} (msgctxt {context:?})", missing.message),
                None => format!("{:?}", missing.message),
            };
            eprintln!(
                "{}",
                tr!(
                    "{locale}: missing translation for {message}; compiled fallback from {resolved}.",
                    locale = missing.locale,
                    message = message,
                    resolved = missing.resolved_locale
                )
            );
        }
        Ok(())
    }

    fn verdict(&self, output: &Self::Output) -> Result<(), CliError> {
        if output.diagnostics.is_empty() {
            return Ok(());
        }
        if self.target == CompileTarget::Rust {
            // The message is the build error's own text, so stderr reads the
            // same with and without `--json`.
            return Err(CliError::CatalogCompilation {
                message: output
                    .diagnostics
                    .iter()
                    .map(|diagnostic| diagnostic.message.as_str())
                    .collect::<Vec<_>>()
                    .join("\n\n"),
            });
        }
        Err(CliError::JsCatalogCompilation {
            message: output
                .diagnostics
                .iter()
                .map(CompileDiagnostic::render)
                .collect::<Vec<_>>()
                .join("\n\n"),
        })
    }
}

impl CompileOptions {
    fn rust_catalog_dir(&self, cwd: &Path) -> PathBuf {
        // Clap requires the catalog directory for the Rust target.
        cwd.join(self.catalog_dir.as_deref().unwrap_or(Path::new("")))
    }

    fn compile_rust(&self, cwd: &Path) -> Result<CatalogUpdate, palamedes_build::Error> {
        // Clap requires the schema for the Rust target.
        let schema = self.schema.as_deref().unwrap_or(Path::new(""));
        let contract = CatalogContract::load(cwd.join(schema))?;
        let output = cwd.join(&self.output);
        let relative = output
            .strip_prefix(cwd)
            .map_err(|_| palamedes_build::Error::Io {
                path: output.clone(),
                source: std::io::Error::new(
                    std::io::ErrorKind::PermissionDenied,
                    "--output must be inside the working directory",
                ),
            })?;
        CatalogBuilder::new(self.rust_catalog_dir(cwd), &contract.source_locale)
            .locales(&self.locale.iter().map(String::as_str).collect::<Vec<_>>())
            .fallback_locales(
                &self
                    .fallback_locale
                    .iter()
                    .map(String::as_str)
                    .collect::<Vec<_>>(),
            )
            .fail_on_missing(self.fail_on_missing)
            .compile_updates_contained(&contract, cwd, relative)
    }
}

/// Maps a Rust catalog build error onto the diagnostic shape of the
/// JavaScript target.
///
/// The build error has no codes of its own, so each kind gets a stable one
/// here; kinds the JavaScript target shares keep its codes. Only what the
/// error names is filled in: its locale, its source message, and the file it
/// read. A PO catalog is always `<catalog-dir>/<locale>.po`, so errors about
/// one catalog's content name that file. The message is the error's own text.
fn rust_diagnostic(error: &palamedes_build::Error, catalog_dir: &Path) -> CompileDiagnostic {
    use palamedes_build::Error;

    let catalog = |locale: &str| {
        Some(
            catalog_dir
                .join(format!("{locale}.po"))
                .to_string_lossy()
                .into_owned(),
        )
    };
    let source_key = |message: &str| {
        Some(CatalogArtifactSourceKey {
            message: message.to_owned(),
            context: None,
        })
    };
    let (code, catalog_path, locale, source_key) = match error {
        Error::Io { path, .. } => (
            IO_ERROR,
            Some(path.to_string_lossy().into_owned()),
            None,
            None,
        ),
        Error::InvalidLocales => (INVALID_LOCALE, None, None, None),
        Error::InvalidLocale { locale } => (INVALID_LOCALE, None, Some(locale), None),
        Error::ParsePo { locale, .. } | Error::InvalidCatalog { locale, .. } => {
            (INVALID_CATALOG, catalog(locale), Some(locale), None)
        }
        Error::CompileCatalog { locale, .. } => (INVALID_CATALOG, None, Some(locale), None),
        Error::UnsupportedMessage {
            locale, message, ..
        } => (UNSUPPORTED_MESSAGE, None, Some(locale), source_key(message)),
        Error::PlaceholderMismatch { locale, message } => (
            PLACEHOLDER_MISMATCH,
            None,
            Some(locale),
            source_key(message),
        ),
        Error::PluralArgument { locale, message } => {
            (PLURAL_ARGUMENT, None, Some(locale), source_key(message))
        }
        Error::MissingTranslation { locale, message } => (
            MISSING_TRANSLATION,
            catalog(locale),
            Some(locale),
            source_key(message),
        ),
        Error::ContractMismatch => (CONTRACT_MISMATCH, None, None, None),
        Error::DecodeContract { path, .. } => (
            INVALID_SCHEMA,
            Some(path.to_string_lossy().into_owned()),
            None,
            None,
        ),
        Error::InvalidContract { .. } => (INVALID_SCHEMA, None, None, None),
        // Serialization failures and errors of build-script-only entry points;
        // new kinds land here until they get a code of their own.
        _ => (COMPILE_FAILED, None, None, None),
    };
    CompileDiagnostic {
        severity: CatalogArtifactDiagnosticSeverity::Error,
        code: code.to_owned(),
        message: error.to_string(),
        catalog_path,
        locale: locale.cloned(),
        requested_locale: None,
        source_key,
        conflicting_catalog_path: None,
    }
}

impl CompileDiagnostic {
    /// Mirrors the bundler's compile errors: catalog, locale, then source.
    fn render(&self) -> String {
        let mut text = match &self.catalog_path {
            Some(catalog_path) => format!("{catalog_path}: {} [{}]", self.message, self.code),
            None => format!("{} [{}]", self.message, self.code),
        };
        if let Some(locale) = &self.locale {
            text.push_str(&format!("\nLocale: {locale}"));
            if let Some(requested) = self
                .requested_locale
                .as_ref()
                .filter(|requested| *requested != locale)
            {
                text.push_str(&format!(" (fallback for {requested})"));
            }
        }
        if let Some(source_key) = &self.source_key {
            text.push_str(&format!("\nSource: {}", source_key.message));
            if let Some(context) = &source_key.context {
                text.push_str(&format!(" [context: {context}]"));
            }
        }
        text
    }
}

/// One compiled message of a locale module and the catalog it came from.
struct MergedMessage {
    code: String,
    catalog_path: String,
    /// Set when the message was compiled from a fallback locale because the
    /// catalog lacks a translation.
    fallback: Option<Fallback>,
}

/// The source message behind a fallback and the locale that supplied it.
struct Fallback {
    source_key: CatalogArtifactSourceKey,
    resolved_locale: String,
}

/// Writes `<output>/<locale>.mjs` for every requested locale, merging all
/// configured catalogs of that locale into one module. Fallbacks come from the
/// configuration, as in the bundler plugins, unless `--fallback-locale`
/// replaces them with one shared chain, as for the Rust target.
///
/// Missing translations are judged on the merged module: a message that one
/// catalog lacks but another translates is complete.
fn compile_js(
    config: &LoadedConfig,
    locales: &[String],
    fallback_locales: &[String],
    fail_on_missing: bool,
    output: &Path,
    routes_out: Option<&Path>,
) -> Result<CompileReport, String> {
    let locales = if locales.is_empty() {
        config.locales.clone()
    } else {
        locales.to_vec()
    };
    let invalid_locale_diagnostics: Vec<CompileDiagnostic> = locales
        .iter()
        .filter(|locale| !is_valid_locale(locale))
        .map(|invalid| CompileDiagnostic {
            severity: CatalogArtifactDiagnosticSeverity::Error,
            code: INVALID_LOCALE.to_owned(),
            message: format!(
                "Invalid locale \"{invalid}\". Locales must use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators."
            ),
            catalog_path: None,
            locale: Some(invalid.clone()),
            requested_locale: Some(invalid.clone()),
            source_key: None,
            conflicting_catalog_path: None,
        })
        .collect();
    if !invalid_locale_diagnostics.is_empty() {
        return Ok(CompileReport {
            update: CatalogUpdate {
                catalogs: Vec::new(),
                missing: Vec::new(),
            },
            route_manifest: None,
            diagnostics: invalid_locale_diagnostics,
        });
    }
    let mut requested = BTreeSet::new();
    if let Some(repeated) = locales
        .iter()
        .find(|locale| !requested.insert(locale.as_str()))
    {
        return Err(format!(
            "--locale {repeated} is given more than once; each locale compiles to one module."
        ));
    }
    if let Some(invalid) = fallback_locales
        .iter()
        .find(|fallback| !is_valid_locale(fallback))
    {
        return Ok(CompileReport {
            update: CatalogUpdate {
                catalogs: Vec::new(),
                missing: Vec::new(),
            },
            route_manifest: None,
            diagnostics: vec![CompileDiagnostic {
                severity: CatalogArtifactDiagnosticSeverity::Error,
                code: INVALID_LOCALE.to_owned(),
                message: format!(
                    "Invalid --fallback-locale \"{invalid}\". Locales must use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators."
                ),
                catalog_path: None,
                locale: Some(invalid.clone()),
                requested_locale: None,
                source_key: None,
                conflicting_catalog_path: None,
            }],
        });
    }
    if let Some(unknown) = fallback_locales
        .iter()
        .find(|fallback| !config.locales.contains(fallback))
    {
        return Err(format!(
            "--fallback-locale {unknown} is not listed in the configured locales ({}).",
            config.locales.join(", ")
        ));
    }

    let mut artifact_config = config.artifact_config();
    if !fallback_locales.is_empty() {
        artifact_config.fallback_locales = Some(FallbackLocales::Shared(fallback_locales.to_vec()));
    }
    let route_manifest_config = routes_out.map(|_| {
        let mut route_config = config.artifact_config();
        if !fallback_locales.is_empty() {
            route_config.fallback_locales =
                Some(FallbackLocales::Shared(fallback_locales.to_vec()));
        }
        route_config
    });
    let shared_catalogs = SharedCatalogSet::load(artifact_config, &locales);

    struct LocaleCompileOutcome {
        diagnostics: Vec<CompileDiagnostic>,
        missing: Vec<MissingTranslation>,
        module: (OsString, PathBuf, String),
    }

    let compile_one_locale = |locale: &String| -> Result<LocaleCompileOutcome, String> {
        let mut locale_diagnostics = Vec::new();
        let mut locale_missing = Vec::new();
        let mut messages = BTreeMap::<String, MergedMessage>::new();
        for (catalog_index, catalog) in config.catalogs.iter().enumerate() {
            let resource = match config.resolve_contained_catalog_path(
                &catalog.path,
                locale,
                catalog.format,
            ) {
                Ok(resource) => resource,
                Err(error) => {
                    let catalog_path = config
                        .resolve_catalog_path(&catalog.path, locale, catalog.format)
                        .to_string_lossy()
                        .into_owned();
                    locale_diagnostics.push(CompileDiagnostic {
                        severity: CatalogArtifactDiagnosticSeverity::Error,
                        code: INVALID_CATALOG.to_owned(),
                        message: error.to_string(),
                        catalog_path: Some(catalog_path),
                        locale: Some(locale.clone()),
                        requested_locale: Some(locale.clone()),
                        source_key: None,
                        conflicting_catalog_path: None,
                    });
                    continue;
                }
            };
            let resource_path = resource.to_string_lossy().into_owned();
            let artifact = match shared_catalogs.compile_catalog(catalog_index, locale, &resource) {
                Ok(artifact) => artifact,
                // A catalog that does not parse or normalize, such as one with
                // a duplicate msgid, is a diagnostic so `--json` reports it.
                Err(message) => {
                    locale_diagnostics.push(CompileDiagnostic {
                        severity: CatalogArtifactDiagnosticSeverity::Error,
                        code: INVALID_CATALOG.to_owned(),
                        message,
                        catalog_path: Some(resource_path.clone()),
                        locale: Some(locale.clone()),
                        requested_locale: Some(locale.clone()),
                        source_key: None,
                        conflicting_catalog_path: None,
                    });
                    continue;
                }
            };

            let errors_before = locale_diagnostics.len();
            for diagnostic in &artifact.diagnostics {
                if diagnostic.severity != CatalogArtifactDiagnosticSeverity::Error {
                    continue;
                }
                // A fallback message belongs to the catalog of its own locale.
                let catalog_path = config
                    .resolve_catalog_path(&catalog.path, &diagnostic.locale, catalog.format)
                    .to_string_lossy()
                    .into_owned();
                locale_diagnostics.push(CompileDiagnostic {
                    severity: diagnostic.severity,
                    code: diagnostic.code.clone(),
                    message: diagnostic.message.clone(),
                    catalog_path: Some(catalog_path),
                    locale: Some(diagnostic.locale.clone()),
                    requested_locale: Some(locale.clone()),
                    source_key: Some(clone_source_key(&diagnostic.source_key)),
                    conflicting_catalog_path: None,
                });
            }

            if locale_diagnostics.len() > errors_before {
                continue;
            }
            let mut fallbacks = BTreeMap::new();
            if config.pseudo_locale.as_deref() != Some(locale.as_str()) {
                for missing in &artifact.missing {
                    fallbacks.insert(
                        missing.compiled_id.as_str(),
                        Fallback {
                            source_key: clone_source_key(&missing.source_key),
                            resolved_locale: missing.resolved_locale.clone().unwrap_or_else(|| {
                                catalog
                                    .effective_source_locale(&config.source_locale)
                                    .to_owned()
                            }),
                        },
                    );
                }
            }

            // Lazily resolve provenance keys from the already-parsed catalogs
            // only if a cross-catalog conflict is actually detected.
            let mut conflict_source_keys: Option<BTreeMap<String, CatalogArtifactSourceKey>> = None;
            for (id, code) in &artifact.messages {
                let fallback = fallbacks.remove(id.as_str());
                match messages.entry(id.clone()) {
                    Entry::Vacant(entry) => {
                        entry.insert(MergedMessage {
                            code: code.clone(),
                            catalog_path: resource_path.clone(),
                            fallback,
                        });
                    }
                    Entry::Occupied(mut entry) => {
                        let existing = entry.get();
                        // The same source message in several catalogs shares
                        // one runtime ID. Identical output is the normal case,
                        // and a translation wins over another catalog's
                        // fallback for the same message.
                        if existing.code == *code
                            || (fallback.is_some() && existing.fallback.is_none())
                        {
                            // A translation that happens to match the
                            // fallback text still completes the message.
                            if fallback.is_none() {
                                entry.get_mut().fallback = None;
                            }
                            continue;
                        }
                        if existing.fallback.is_some() && fallback.is_none() {
                            entry.insert(MergedMessage {
                                code: code.clone(),
                                catalog_path: resource_path.clone(),
                                fallback,
                            });
                            continue;
                        }
                        let source_keys = conflict_source_keys.get_or_insert_with(|| {
                            shared_catalogs
                                .source_keys_for_catalog(catalog_index, locale, &resource)
                                .unwrap_or_default()
                        });
                        locale_diagnostics.push(CompileDiagnostic {
                            severity: CatalogArtifactDiagnosticSeverity::Error,
                            code: CONFLICTING_MESSAGE.to_owned(),
                            message: format!(
                                "Compiles differently than in {}; one locale module cannot hold both translations of a shared message.",
                                existing.catalog_path
                            ),
                            catalog_path: Some(resource_path.clone()),
                            locale: Some(locale.clone()),
                            requested_locale: Some(locale.clone()),
                            source_key: source_keys.get(entry.key()).cloned(),
                            conflicting_catalog_path: Some(existing.catalog_path.clone()),
                        });
                    }
                }
            }
        }

        // Only fallbacks that no catalog translates are missing.
        let mut fallbacks = messages
            .values()
            .filter_map(|message| {
                message
                    .fallback
                    .as_ref()
                    .map(|fallback| (fallback, &message.catalog_path))
            })
            .collect::<Vec<_>>();
        fallbacks.sort_by(|(left, _), (right, _)| {
            (&left.source_key.message, &left.source_key.context)
                .cmp(&(&right.source_key.message, &right.source_key.context))
        });
        for (fallback, catalog_path) in fallbacks {
            let resolved_locale = &fallback.resolved_locale;
            if fail_on_missing {
                locale_diagnostics.push(CompileDiagnostic {
                    severity: CatalogArtifactDiagnosticSeverity::Error,
                    code: MISSING_TRANSLATION.to_owned(),
                    message: format!(
                        "Missing or fuzzy translation; --fail-on-missing rejects the fallback from {resolved_locale}."
                    ),
                    catalog_path: Some(catalog_path.clone()),
                    locale: Some(locale.clone()),
                    requested_locale: Some(locale.clone()),
                    source_key: Some(clone_source_key(&fallback.source_key)),
                    conflicting_catalog_path: None,
                });
            } else {
                locale_missing.push(MissingTranslation {
                    locale: locale.clone(),
                    message: fallback.source_key.message.clone(),
                    context: fallback.source_key.context.clone(),
                    resolved_locale: resolved_locale.clone(),
                });
            }
        }

        let messages = messages
            .into_iter()
            .map(|(id, message)| (id, message.code))
            .collect::<BTreeMap<_, _>>();
        let (file_name, module_path) = resolve_compiled_js_module_path(output, locale)?;
        let code = render_catalog_module(&messages, locale, &module_path.to_string_lossy())
            .map_err(|error| error.to_string())?;
        Ok(LocaleCompileOutcome {
            diagnostics: locale_diagnostics,
            missing: locale_missing,
            module: (file_name, module_path, code),
        })
    };

    let worker_count = locales.len().min(
        std::thread::available_parallelism()
            .map(std::num::NonZeroUsize::get)
            .unwrap_or(1),
    );
    let mut outcomes: Vec<Option<Result<LocaleCompileOutcome, String>>> = Vec::new();
    outcomes.resize_with(locales.len(), || None);

    if worker_count <= 1 {
        for (slot, locale) in outcomes.iter_mut().zip(&locales) {
            *slot = Some(compile_one_locale(locale));
        }
    } else {
        let locales_slice = locales.as_slice();
        let compile_one_locale_ref = &compile_one_locale;
        let collected = std::thread::scope(|scope| {
            let handles = (0..worker_count)
                .map(|worker| {
                    scope.spawn(move || {
                        locales_slice
                            .iter()
                            .enumerate()
                            .skip(worker)
                            .step_by(worker_count)
                            .map(|(index, locale)| (index, compile_one_locale_ref(locale)))
                            .collect::<Vec<_>>()
                    })
                })
                .collect::<Vec<_>>();
            handles
                .into_iter()
                .flat_map(|handle| handle.join().expect("catalog compile worker panicked"))
                .collect::<Vec<_>>()
        });
        for (index, outcome) in collected {
            outcomes[index] = Some(outcome);
        }
    }

    let mut update = CatalogUpdate {
        catalogs: Vec::new(),
        missing: Vec::new(),
    };
    let mut diagnostics = Vec::new();
    let mut modules = Vec::with_capacity(locales.len());
    for outcome in outcomes {
        let outcome = outcome.expect("every locale produces a compile outcome")?;
        diagnostics.extend(outcome.diagnostics);
        update.missing.extend(outcome.missing);
        modules.push(outcome.module);
    }

    let mut route_manifest_code = None;
    if let (Some(_), Some(route_config)) = (routes_out, route_manifest_config) {
        let route_result = compile_route_manifest(RouteManifestRequest {
            config: route_config,
            locales,
            default_locale: None,
        })
        .map_err(|error| error.to_string())?;
        for diagnostic in route_result.diagnostics {
            diagnostics.push(CompileDiagnostic {
                severity: match diagnostic.severity {
                    CatalogDiagnosticSeverity::Info => CatalogArtifactDiagnosticSeverity::Info,
                    CatalogDiagnosticSeverity::Warning => {
                        CatalogArtifactDiagnosticSeverity::Warning
                    }
                    CatalogDiagnosticSeverity::Error => CatalogArtifactDiagnosticSeverity::Error,
                },
                code: diagnostic.code,
                message: diagnostic.message,
                catalog_path: diagnostic.catalog_path,
                locale: diagnostic.locale.clone(),
                requested_locale: diagnostic.locale,
                source_key: diagnostic.source_key.map(|key| CatalogArtifactSourceKey {
                    message: key.message,
                    context: key.context,
                }),
                conflicting_catalog_path: None,
            });
        }
        route_manifest_code = route_result.code;
    }

    let mut route_manifest_written = None;
    if diagnostics.is_empty() {
        let relative = output.strip_prefix(&config.root_dir).map_err(|_| {
            format!(
                "{}: --output must be inside the project directory",
                output.display()
            )
        })?;
        let output_dir = ContainedDir::open_subpath(&config.root_dir, relative, true)
            .map_err(|error| format!("{}: {error}", output.display()))?
            .ok_or_else(|| format!("{}: output directory is unavailable", output.display()))?;
        for (file_name, module_path, _) in &modules {
            output_dir
                .reject_symlink_or_hard_link(file_name)
                .map_err(|error| format!("{}: {error}", module_path.display()))?;
        }
        let prepared_route_output = if let (Some(route_path), Some(code)) =
            (routes_out, route_manifest_code)
        {
            let (relative_parent, file_name) =
                split_relative_catalog_path(&config.root_dir, route_path).map_err(|error| {
                    format!(
                        "{}: --routes-out must be inside the project directory ({error})",
                        route_path.display()
                    )
                })?;
            let route_dir = ContainedDir::open_subpath(&config.root_dir, &relative_parent, true)
                .map_err(|error| format!("{}: {error}", route_path.display()))?
                .ok_or_else(|| {
                    format!(
                        "{}: route manifest output directory is unavailable",
                        route_path.display()
                    )
                })?;
            route_dir
                .reject_symlink_or_hard_link(&file_name)
                .map_err(|error| format!("{}: {error}", route_path.display()))?;
            Some((route_dir, file_name, route_path.to_path_buf(), code))
        } else {
            None
        };
        for (file_name, module_path, code) in modules {
            let contents = format!("{code}\n");
            output_dir
                .write_file_in_place(&file_name, contents.as_bytes())
                .map_err(|error| format!("{}: {error}", module_path.display()))?;
            update.catalogs.push(module_path);
        }
        if let Some((route_dir, file_name, route_path, code)) = prepared_route_output {
            route_dir
                .write_file_in_place(&file_name, code.as_bytes())
                .map_err(|error| format!("{}: {error}", route_path.display()))?;
            route_manifest_written = Some(route_path);
        }
    }
    Ok(CompileReport {
        update,
        route_manifest: route_manifest_written,
        diagnostics,
    })
}

fn resolve_compiled_js_module_path(
    output: &Path,
    locale: &str,
) -> Result<(OsString, PathBuf), String> {
    if !is_valid_locale(locale) {
        return Err(format!(
            "Invalid locale \"{locale}\". Locales must use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators."
        ));
    }
    let file_name = format!("{locale}.mjs");
    let mut components = Path::new(&file_name).components();
    if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
        return Err(format!(
            "Compiled module filename \"{file_name}\" for locale \"{locale}\" must be a single path segment."
        ));
    }
    let module_path = output.join(&file_name);
    if module_path.parent() != Some(output)
        || module_path.file_name() != Some(OsStr::new(&file_name))
    {
        return Err(format!(
            "Compiled module path {} must be a direct child of {}.",
            module_path.display(),
            output.display()
        ));
    }
    Ok((OsString::from(file_name), module_path))
}

fn clone_source_key(source_key: &CatalogArtifactSourceKey) -> CatalogArtifactSourceKey {
    CatalogArtifactSourceKey {
        message: source_key.message.clone(),
        context: source_key.context.clone(),
    }
}

impl CompileOptions {
    pub(crate) fn telemetry_config(&self) -> Option<&std::path::Path> {
        self.config.as_deref()
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use super::{compile_js, resolve_compiled_js_module_path};
    use crate::commands::test_support::temp_dir;
    use crate::config::load_config;

    #[test]
    fn compiled_js_module_paths_stay_direct_children_of_output() {
        let output = Path::new("/tmp/out");
        assert_eq!(
            resolve_compiled_js_module_path(output, "de-AT")
                .expect("valid locale")
                .1,
            output.join("de-AT.mjs")
        );
        for invalid in [
            "",
            ".",
            "..",
            "../outside",
            "../../../tmp/pwned",
            "nested/de",
            r"nested\de",
            ".hidden",
            "de.",
        ] {
            assert!(
                resolve_compiled_js_module_path(output, invalid).is_err(),
                "expected invalid compiled locale to be rejected: {invalid:?}"
            );
        }
    }

    #[test]
    fn compile_js_rejects_traversal_locales_before_writing() {
        let app = temp_dir("compile-js-traversal-locale");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write po");
        let config = load_config(&app, None).expect("load config");
        let output = app.join("out");

        let report = compile_js(
            &config,
            &["../escaped".to_owned()],
            &[],
            false,
            &output,
            None,
        )
        .expect("invalid locale should return a CompileReport diagnostic");
        assert!(report.update.catalogs.is_empty());
        assert_eq!(report.diagnostics.len(), 1);
        assert_eq!(report.diagnostics[0].code, "compile.invalid_locale");
        assert_eq!(report.diagnostics[0].locale.as_deref(), Some("../escaped"));
        assert!(report.diagnostics[0].message.contains("Invalid locale"));
        assert!(!app.join("escaped.mjs").exists());
        assert!(!output.exists());
    }

    #[cfg(unix)]
    #[test]
    fn compile_js_rejects_symlink_output_escaping_output_dir() {
        use std::os::unix::fs::symlink;

        let outside = temp_dir("compile-js-symlink-outside");
        let app = temp_dir("compile-js-symlink-app");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write po");
        let config = load_config(&app, None).expect("load config");
        let output = app.join("out");
        fs::create_dir_all(&output).expect("create output dir");

        let escaped_target = outside.join("pwned.mjs");
        fs::write(&escaped_target, "original").expect("seed outside file");
        symlink(&escaped_target, output.join("en.mjs")).expect("create escaping symlink");

        let error = compile_js(&config, &["en".to_owned()], &[], false, &output, None)
            .expect_err("escaping output symlink must be rejected");
        assert!(
            error.contains("refusing to write through symlink"),
            "got: {error}"
        );
        assert_eq!(
            fs::read_to_string(&escaped_target).expect("read outside file"),
            "original"
        );

        // Dangling symlink pointing outside must also be rejected.
        fs::remove_file(output.join("en.mjs")).expect("remove symlink");
        let dangling_target = outside.join("new.mjs");
        symlink(&dangling_target, output.join("en.mjs")).expect("create dangling symlink");

        let error = compile_js(&config, &["en".to_owned()], &[], false, &output, None)
            .expect_err("dangling output symlink must be rejected");
        assert!(
            error.contains("refusing to write through symlink"),
            "got: {error}"
        );
        assert!(!dangling_target.exists());
    }

    #[cfg(unix)]
    #[test]
    fn compile_js_preserves_umask_and_existing_permissions_on_modules() {
        use std::os::unix::fs::PermissionsExt;

        let app = temp_dir("compile-js-permissions");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write po");
        let config = load_config(&app, None).expect("load config");
        let output = app.join("out");

        // Compare newly created module permissions with a sibling file created via `fs::write`.
        fs::create_dir_all(&output).expect("create output dir");
        let baseline = output.join("baseline.txt");
        fs::write(&baseline, "baseline").expect("write baseline");
        let baseline_mode = fs::metadata(&baseline)
            .expect("baseline metadata")
            .permissions()
            .mode()
            & 0o7777;

        compile_js(&config, &["en".to_owned()], &[], false, &output, None)
            .expect("initial compile succeeds");
        let created_mode = fs::metadata(output.join("en.mjs"))
            .expect("created metadata")
            .permissions()
            .mode()
            & 0o7777;
        assert_eq!(created_mode, baseline_mode);

        // Existing custom permissions (including private 0600 files) must survive atomic replacement.
        for mode in [0o640, 0o600] {
            fs::set_permissions(output.join("en.mjs"), fs::Permissions::from_mode(mode))
                .expect("chmod existing module");
            compile_js(&config, &["en".to_owned()], &[], false, &output, None)
                .expect("recompile succeeds");
            let preserved_mode = fs::metadata(output.join("en.mjs"))
                .expect("preserved metadata")
                .permissions()
                .mode()
                & 0o7777;
            assert_eq!(preserved_mode, mode);
        }
    }

    #[cfg(unix)]
    #[test]
    fn compile_js_reports_primary_catalog_containment_failures_as_diagnostics() {
        use std::os::unix::fs::symlink;

        let outside = temp_dir("compile-js-primary-diag-outside");
        let app = temp_dir("compile-js-primary-diag-app");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        symlink(
            outside.join("dangling.po"),
            app.join("locales/en/messages.po"),
        )
        .expect("create dangling primary catalog symlink");
        let config = load_config(&app, None).expect("load config");
        let output = app.join("out");

        let report = compile_js(&config, &["en".to_owned()], &[], false, &output, None)
            .expect("primary containment error must be reported in CompileReport");
        assert!(report.update.catalogs.is_empty());
        assert_eq!(report.diagnostics.len(), 1);
        assert_eq!(report.diagnostics[0].code, "compile.invalid_catalog");
        assert_eq!(report.diagnostics[0].locale.as_deref(), Some("en"));
        assert!(!output.exists());
    }

    #[test]
    fn compile_js_refuses_to_overwrite_hard_linked_output_target() {
        let outside = temp_dir("compile-js-hardlink-outside");
        let app = temp_dir("compile-js-hardlink-app");
        fs::create_dir_all(app.join("locales/en")).expect("create en locale dir");
        fs::create_dir_all(app.join("locales/de")).expect("create de locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en, de]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write en po");
        fs::write(
            app.join("locales/de/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hallo\"\n",
        )
        .expect("write de po");
        let config = load_config(&app, None).expect("load config");
        let output = app.join("out");
        fs::create_dir_all(&output).expect("create output dir");

        // Seed an earlier writable locale (`en.mjs`) and a later hard-linked
        // locale (`de.mjs`); preflight must reject `de.mjs` before touching `en.mjs`.
        let en_module = output.join("en.mjs");
        fs::write(&en_module, "export const prior = true;\n").expect("seed en.mjs");
        let outside_file = outside.join("victim.mjs");
        fs::write(&outside_file, "do-not-overwrite").expect("seed outside file");
        fs::hard_link(&outside_file, output.join("de.mjs")).expect("create hard link");

        let error = compile_js(
            &config,
            &["en".to_owned(), "de".to_owned()],
            &[],
            false,
            &output,
            None,
        )
        .expect_err("hard-linked output target must be rejected");
        assert!(
            error.contains("hard-linked"),
            "expected hard-link containment error, got: {error}"
        );
        assert_eq!(
            fs::read_to_string(&en_module).expect("read prior en.mjs"),
            "export const prior = true;\n",
            "earlier locale must not be rewritten when a later locale fails preflight"
        );
        assert_eq!(
            fs::read_to_string(&outside_file).expect("read outside file"),
            "do-not-overwrite"
        );
    }

    #[cfg(unix)]
    #[test]
    fn compile_js_refuses_to_overwrite_read_only_existing_module() {
        use std::os::unix::fs::PermissionsExt;

        let app = temp_dir("compile-js-readonly-module");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write po");
        let config = load_config(&app, None).expect("load config");
        let output = app.join("out");
        fs::create_dir_all(&output).expect("create output dir");
        let module_path = output.join("en.mjs");
        fs::write(&module_path, "export const original = true;\n").expect("seed module");
        fs::set_permissions(&module_path, fs::Permissions::from_mode(0o444))
            .expect("chmod 0444 module");

        if fs::OpenOptions::new()
            .write(true)
            .open(&module_path)
            .is_ok()
        {
            fs::set_permissions(&module_path, fs::Permissions::from_mode(0o644)).expect("restore");
            return;
        }

        let error = compile_js(&config, &["en".to_owned()], &[], false, &output, None)
            .expect_err("read-only existing module must not be overwritten");
        assert!(
            error.contains("en.mjs"),
            "expected module path in error, got: {error}"
        );
        assert_eq!(
            fs::read_to_string(&module_path).expect("read unchanged module"),
            "export const original = true;\n"
        );
        fs::set_permissions(&module_path, fs::Permissions::from_mode(0o644)).expect("restore");
    }

    #[cfg(unix)]
    #[test]
    fn compile_js_creates_missing_output_dirs_without_group_or_world_write_bits() {
        use std::os::unix::fs::PermissionsExt;

        let app = temp_dir("compile-js-output-dir-mode");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}/messages\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en/messages.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write po");
        let existing_parent = app.join("existing-parent");
        fs::create_dir(&existing_parent).expect("create existing parent");
        fs::set_permissions(&existing_parent, fs::Permissions::from_mode(0o775))
            .expect("chmod 0775 existing parent");

        let config = load_config(&app, None).expect("load config");
        let output = existing_parent.join("nested/js-out");
        compile_js(&config, &["en".to_owned()], &[], false, &output, None)
            .expect("compile_js must create stageable output directory");

        assert!(output.join("en.mjs").is_file());
        let nested_mode = fs::metadata(existing_parent.join("nested"))
            .expect("stat nested")
            .permissions()
            .mode();
        let output_mode = fs::metadata(&output)
            .expect("stat output")
            .permissions()
            .mode();
        assert_eq!(
            nested_mode & 0o0022,
            0,
            "newly created ancestor must not be group/world-writable"
        );
        assert_eq!(
            output_mode & 0o0022,
            0,
            "newly created output dir must not be group/world-writable"
        );
        let existing_mode = fs::metadata(&existing_parent)
            .expect("stat existing parent")
            .permissions()
            .mode()
            & 0o777;
        assert_eq!(
            existing_mode, 0o775,
            "pre-existing ancestor directory permissions must not be modified"
        );
        fs::set_permissions(&existing_parent, fs::Permissions::from_mode(0o755)).expect("restore");
    }

    #[test]
    fn compile_js_uses_per_catalog_source_locale_for_fallbacks() {
        let app = temp_dir("compile-js-per-catalog-source-locale");
        fs::create_dir_all(app.join("locales/app")).expect("create app locales");
        fs::create_dir_all(app.join("locales/blog")).expect("create blog locales");
        fs::write(
            app.join("palamedes.yaml"),
            r#"locales: [en, de]
source-locale: en
catalogs:
  - path: locales/app/{locale}
    include: [src/app]
  - path: locales/blog/{locale}
    source-locale: de
    include: [src/blog]
"#,
        )
        .expect("write config");
        fs::write(
            app.join("locales/app/en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("app en");
        fs::write(
            app.join("locales/app/de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hello\"\nmsgstr \"\"\n",
        )
        .expect("app de");
        fs::write(
            app.join("locales/blog/de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Willkommen\"\nmsgstr \"Willkommen\"\n",
        )
        .expect("blog de");
        fs::write(
            app.join("locales/blog/en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Willkommen\"\nmsgstr \"\"\n",
        )
        .expect("blog en");

        let config = load_config(&app, None).expect("load config");
        let output = app.join("compiled");
        let report = compile_js(&config, &[], &[], false, &output, None).expect("compile js");

        assert!(
            report.diagnostics.is_empty(),
            "got: {:?}",
            report.diagnostics
        );
        assert_eq!(report.update.catalogs.len(), 2);
        let missing_pairs = report
            .update
            .missing
            .iter()
            .map(|item| {
                (
                    item.locale.as_str(),
                    item.message.as_str(),
                    item.resolved_locale.as_str(),
                )
            })
            .collect::<Vec<_>>();
        assert_eq!(
            missing_pairs,
            vec![("en", "Willkommen", "de"), ("de", "Hello", "en")]
        );
        assert!(
            fs::read_to_string(output.join("en.mjs"))
                .expect("read en.mjs")
                .contains("Willkommen")
        );
        assert!(
            fs::read_to_string(output.join("de.mjs"))
                .expect("read de.mjs")
                .contains("Hello")
        );
        assert!(report.route_manifest.is_none());
    }

    #[test]
    fn compile_js_writes_route_manifest_when_routes_out_is_requested() {
        let app = temp_dir("compile-js-routes-out");
        fs::create_dir_all(app.join("locales")).expect("create locales dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en, de]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Welcome\"\nmsgstr \"\"\n\nmsgctxt \"URL Slug\"\nmsgid \"products\"\nmsgstr \"\"\n",
        )
        .expect("write en.po");
        fs::write(
            app.join("locales/de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Welcome\"\nmsgstr \"Willkommen\"\n\nmsgctxt \"URL Slug\"\nmsgid \"products\"\nmsgstr \"produkte\"\n",
        )
        .expect("write de.po");

        let config = load_config(&app, None).expect("load config");
        let output = app.join("compiled/catalogs");
        let routes_out = app.join("compiled/routes.mjs");
        let report = compile_js(&config, &[], &[], false, &output, Some(&routes_out))
            .expect("compile js with routes-out");

        assert!(report.diagnostics.is_empty(), "{:?}", report.diagnostics);
        assert_eq!(report.route_manifest.as_deref(), Some(routes_out.as_path()));
        let manifest_code = fs::read_to_string(&routes_out).expect("read routes.mjs");
        assert!(manifest_code.contains("export const routeManifestData = "));
        assert!(manifest_code.contains("\"en\":{\"products\":\"products\"}"));
        assert!(manifest_code.contains("\"de\":{\"products\":\"produkte\"}"));
        // `createRouteManifest()` reads `sourceLocale`, like the one in `palamedes:routes`.
        assert!(manifest_code.contains("\"sourceLocale\":\"en\""));
        assert!(!manifest_code.contains("defaultLocale"));
        assert!(!manifest_code.contains("Welcome"));
        assert!(!manifest_code.contains("Willkommen"));

        // Without the source locale among the compiled ones, it has no segment map to point to.
        compile_js(
            &config,
            &["de".to_owned()],
            &[],
            false,
            &output,
            Some(&routes_out),
        )
        .expect("compile one locale with routes-out");
        let manifest_code = fs::read_to_string(&routes_out).expect("read routes.mjs");
        assert!(manifest_code.contains("\"locales\":[\"de\"]"));
        assert!(!manifest_code.contains("sourceLocale"));
    }

    #[test]
    fn compile_js_rejects_route_slug_collision_without_writing_outputs() {
        let app = temp_dir("compile-js-routes-collision");
        fs::create_dir_all(app.join("locales")).expect("create locales dir");
        fs::write(
            app.join("palamedes.yaml"),
            "locales: [en, de]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}\n    include: [src]\n",
        )
        .expect("write config");
        fs::write(
            app.join("locales/en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"products\"\nmsgstr \"\"\n\nmsgctxt \"URL Slug\"\nmsgid \"goods\"\nmsgstr \"\"\n",
        )
        .expect("write en.po");
        fs::write(
            app.join("locales/de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"products\"\nmsgstr \"produkte\"\n\nmsgctxt \"URL Slug\"\nmsgid \"goods\"\nmsgstr \"produkte\"\n",
        )
        .expect("write de.po");

        let config = load_config(&app, None).expect("load config");
        let output = app.join("compiled/catalogs");
        let routes_out = app.join("compiled/routes.mjs");
        let report = compile_js(&config, &[], &[], false, &output, Some(&routes_out))
            .expect("compile js returns collision diagnostics");

        assert!(report.update.catalogs.is_empty());
        assert!(report.route_manifest.is_none());
        assert!(
            report
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "route-slug-collision")
        );
        assert!(!output.exists());
        assert!(!routes_out.exists());
    }
}

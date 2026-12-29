use std::collections::BTreeMap;
use std::path::{Component, Path, PathBuf};

use ::config as config_rs;
use palamedes::{
    CatalogArtifactConfig, CatalogConfig, ExtractCatalogMessagesOptions, FallbackLocales,
    MdxOptions, PalamedesCatalogFormat, PoLineBreaks, PoOutputOptions, SourceRuleLevel,
    SourceRuleOptions,
};
use serde::{Deserialize, Serialize};
use thiserror::Error;

pub const CONFIG_FILENAME: &str = "palamedes.yaml";
pub const CONFIG_FILENAMES: &[&str] = &[
    CONFIG_FILENAME,
    "palamedes.yml",
    "palamedes.json",
    "palamedes.toml",
];

/// JS/TS config files the JS plugin loaders can read but the native CLI
/// cannot. Detected only to produce a specific error instead of the generic
/// "could not find a config".
const JS_CONFIG_FILENAMES: &[&str] = &[
    "palamedes.config.ts",
    "palamedes.config.js",
    "palamedes.config.mjs",
    "palamedes.config.cjs",
];

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error(
        "Could not find a Palamedes config. Expected one of palamedes.yaml, palamedes.yml, palamedes.json, palamedes.toml."
    )]
    NotFound,
    #[error(
        "Found {path}, but pmds only loads data configs. Create palamedes.yaml, palamedes.yml, palamedes.json, or palamedes.toml; JavaScript and TypeScript configs are not executable CLI configuration."
    )]
    JsConfigUnsupported { path: PathBuf },
    #[error("Palamedes config does not exist: {path}")]
    MissingExplicit { path: PathBuf },
    #[error("Could not parse Palamedes config {path}: {source}")]
    Parse {
        path: PathBuf,
        #[source]
        source: Box<config_rs::ConfigError>,
    },
    #[error("Invalid Palamedes config in {path}: {message}")]
    Invalid { path: PathBuf, message: String },
    #[error(
        "Catalog path {path} matches multiple configured catalogs ({catalogs}); refusing to choose one."
    )]
    AmbiguousCatalogPath { path: PathBuf, catalogs: String },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadedConfig {
    pub config_path: PathBuf,
    pub root_dir: PathBuf,
    pub source_reference_root: PathBuf,
    pub reference_scopes: bool,
    pub locales: Vec<String>,
    pub source_locale: String,
    pub fallback_locales: Option<ConfigFallbackLocales>,
    pub pseudo_locale: Option<String>,
    pub catalogs: Vec<ConfigCatalog>,
    /// Shared MDX extraction and compilation semantics.
    pub mdx: MdxOptions,
    /// Source-authoring lint rule configuration.
    pub lint: ConfigLintOptions,
    /// Worker threads for the parallel extraction pass; `None` uses the
    /// measured default in the core.
    pub extract_threads: Option<usize>,
    /// Whether extraction may reuse the on-disk cache.
    pub extract_cache: bool,
    /// Explicit binary plugins resolved only for external command namespaces.
    pub plugins: Vec<ConfigPluginDeclaration>,
    /// Raw config file bytes observed at load time, used by watch mode to avoid
    /// a redundant startup reload when the file has not changed.
    #[serde(skip)]
    pub(crate) config_raw_bytes: Option<Vec<u8>>,
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(default, rename_all = "kebab-case", deny_unknown_fields)]
pub struct ConfigLintOptions {
    pub rules: ConfigLintRules,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(default, rename_all = "kebab-case", deny_unknown_fields)]
pub struct ConfigLintRules {
    pub placeholder_only: SourceRuleLevel,
    pub empty_component_only: SourceRuleLevel,
    pub prefer_trans_in_jsx: SourceRuleLevel,
    pub pseudo_plural: SourceRuleLevel,
}

impl Default for ConfigLintRules {
    fn default() -> Self {
        let defaults = SourceRuleOptions::default();
        Self {
            placeholder_only: defaults.placeholder_only,
            empty_component_only: defaults.empty_component_only,
            prefer_trans_in_jsx: defaults.prefer_trans_in_jsx,
            pseudo_plural: defaults.pseudo_plural,
        }
    }
}

impl From<ConfigLintRules> for SourceRuleOptions {
    fn from(value: ConfigLintRules) -> Self {
        Self {
            placeholder_only: value.placeholder_only,
            empty_component_only: value.empty_component_only,
            prefer_trans_in_jsx: value.prefer_trans_in_jsx,
            pseudo_plural: value.pseudo_plural,
        }
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(
    rename_all(serialize = "camelCase", deserialize = "kebab-case"),
    deny_unknown_fields
)]
pub struct ConfigCatalog {
    pub path: String,
    #[serde(default)]
    pub format: PalamedesCatalogFormat,
    #[serde(default)]
    pub po: Option<ConfigPoOutputOptions>,
    #[serde(
        default,
        alias = "source_locale",
        skip_serializing_if = "Option::is_none"
    )]
    pub source_locale: Option<String>,
    pub include: Vec<String>,
    #[serde(default)]
    pub exclude: Vec<String>,
}

impl ConfigCatalog {
    /// Returns this catalog's effective source locale, falling back to
    /// `default_source_locale` when no per-catalog override is set.
    #[must_use]
    pub fn effective_source_locale<'a>(&'a self, default_source_locale: &'a str) -> &'a str {
        self.source_locale
            .as_deref()
            .unwrap_or(default_source_locale)
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(
    rename_all(serialize = "camelCase", deserialize = "kebab-case"),
    deny_unknown_fields
)]
pub struct ConfigPoOutputOptions {
    #[serde(default, alias = "line_breaks")]
    pub line_breaks: PoLineBreaks,
}

impl From<ConfigPoOutputOptions> for PoOutputOptions {
    fn from(value: ConfigPoOutputOptions) -> Self {
        Self {
            line_breaks: value.line_breaks,
        }
    }
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(untagged)]
pub enum ConfigFallbackLocales {
    Shared(Vec<String>),
    PerLocale(BTreeMap<String, Vec<String>>),
}

/// A configured binary plugin package or executable plus optional JSON data.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(untagged)]
pub enum ConfigPluginDeclaration {
    Specifier(String),
    Configured(String, serde_json::Value),
}

impl ConfigPluginDeclaration {
    pub fn specifier(&self) -> &str {
        match self {
            Self::Specifier(specifier) | Self::Configured(specifier, _) => specifier,
        }
    }

    pub fn options(&self) -> serde_json::Value {
        match self {
            Self::Specifier(_) => serde_json::Value::Null,
            Self::Configured(_, options) => options.clone(),
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) struct RawConfig {
    locales: Vec<String>,
    #[serde(alias = "source_locale")]
    source_locale: String,
    #[serde(default, alias = "fallback_locales")]
    fallback_locales: Option<ConfigFallbackLocales>,
    #[serde(default, alias = "pseudo_locale")]
    pseudo_locale: Option<String>,
    #[serde(default, alias = "source_reference_root")]
    source_reference_root: Option<String>,
    #[serde(default, alias = "extract_threads")]
    extract_threads: Option<usize>,
    #[serde(default = "default_reference_scopes", alias = "reference_scopes")]
    reference_scopes: bool,
    #[serde(default = "default_true", alias = "extract_cache")]
    extract_cache: bool,
    #[serde(default)]
    mdx: MdxOptions,
    #[serde(default)]
    lint: ConfigLintOptions,
    catalogs: Vec<ConfigCatalog>,
    #[serde(default)]
    plugins: Vec<ConfigPluginDeclaration>,
}

const fn default_true() -> bool {
    true
}

pub fn load_config(cwd: &Path, explicit_path: Option<&Path>) -> Result<LoadedConfig, ConfigError> {
    let config_path = resolve_config_path(cwd, explicit_path)?;
    let config_raw_bytes = std::fs::read(&config_path).ok();
    let value = config_rs::Config::builder()
        .add_source(config_rs::File::from(config_path.as_path()))
        .build()
        .and_then(config_rs::Config::try_deserialize::<serde_json::Value>)
        .map_err(|source| ConfigError::Parse {
            path: config_path.clone(),
            source: Box::new(source),
        })?;
    let raw = parse_config_value(value, &config_path)?;
    let mut loaded = normalize_config(raw, config_path)?;
    loaded.config_raw_bytes = config_raw_bytes;
    Ok(loaded)
}

/// Parse and validate data without resolving paths, reading files, or loading plugins.
pub(crate) fn parse_config_value(
    value: serde_json::Value,
    path: &Path,
) -> Result<RawConfig, ConfigError> {
    check_top_level_keys(&value, path)?;
    let raw: RawConfig = serde_json::from_value(value).map_err(|source| ConfigError::Invalid {
        path: path.to_path_buf(),
        message: source.to_string(),
    })?;
    validate_config(&raw, path)?;
    Ok(raw)
}

/// Data configs are kebab-case (with snake_case aliases). Lingui-style
/// camelCase spellings of known keys used to be dropped silently — changing
/// pseudo-locale exclusion, fallback chains, and origin-path style without a
/// trace. Reject them loudly; reserved top-level metadata remains open.
fn check_top_level_keys(value: &serde_json::Value, path: &Path) -> Result<(), ConfigError> {
    let Some(map) = value.as_object() else {
        return Ok(());
    };
    for key in map.keys() {
        if let Some(kebab) = camel_case_key_hint(key) {
            return invalid(
                path,
                &format!(
                    "unknown key \"{key}\". Palamedes data configs use kebab-case: \"{kebab}\"."
                ),
            );
        }
    }
    check_object_keys(map, path, "", DATA_CONFIG_KEYS, true)?;
    check_nested_keys(value, path)
}

const DATA_CONFIG_KEYS: &[&str] = &[
    "locales",
    "source-locale",
    "source_locale",
    "fallback-locales",
    "fallback_locales",
    "pseudo-locale",
    "pseudo_locale",
    "source-reference-root",
    "source_reference_root",
    "reference-scopes",
    "reference_scopes",
    "extract-threads",
    "extract_threads",
    "extract-cache",
    "extract_cache",
    "mdx",
    "lint",
    "catalogs",
    "plugins",
];

fn check_object_keys(
    object: &serde_json::Map<String, serde_json::Value>,
    path: &Path,
    field_path: &str,
    known_keys: &[&str],
    allow_data_metadata: bool,
) -> Result<(), ConfigError> {
    if let Some(key) = object.keys().find(|key| {
        !known_keys.contains(&key.as_str()) && (!allow_data_metadata || !is_data_metadata_key(key))
    }) {
        let suggestion = suggest_known_key(key, known_keys)
            .map(|suggestion| format!(" Did you mean \"{suggestion}\"?"))
            .unwrap_or_default();
        return invalid(
            path,
            &format!("unknown key \"{field_path}{key}\".{suggestion}"),
        );
    }
    Ok(())
}

fn suggest_known_key<'a>(key: &str, known_keys: &'a [&str]) -> Option<&'a str> {
    let max_distance = std::cmp::max(1, key.chars().count() / 3);
    let mut best_match = None;
    let mut best_distance = usize::MAX;

    for known_key in known_keys {
        let distance = levenshtein_distance(key, known_key);
        if distance < best_distance {
            best_match = Some(*known_key);
            best_distance = distance;
        }
    }

    (best_distance <= max_distance)
        .then_some(best_match)
        .flatten()
}

fn levenshtein_distance(left: &str, right: &str) -> usize {
    let right: Vec<char> = right.chars().collect();
    let mut previous: Vec<usize> = (0..=right.len()).collect();

    for (left_index, left_char) in left.chars().enumerate() {
        let mut current = vec![left_index + 1];
        for (right_index, right_char) in right.iter().enumerate() {
            current.push(std::cmp::min(
                current[right_index] + 1,
                std::cmp::min(
                    previous[right_index + 1] + 1,
                    previous[right_index] + usize::from(left_char != *right_char),
                ),
            ));
        }
        previous = current;
    }

    previous[right.len()]
}

/// MDX keys that Palamedes v2 renamed to `include-source-metadata`.
const REMOVED_MDX_SOURCE_METADATA_KEYS: &[&str] = &[
    "keep-source-fallbacks",
    "keep_source_fallbacks",
    "keepSourceFallbacks",
];

fn removed_mdx_source_metadata_key_message(key: &str) -> String {
    format!(
        "Palamedes v2 renamed mdx.{key} to mdx.include-source-metadata: it only adds diagnostic source metadata. Rename the key; the v2 default is false."
    )
}

fn check_nested_keys(value: &serde_json::Value, path: &Path) -> Result<(), ConfigError> {
    const MDX_CAMEL_CASE_KEYS: &[(&str, &str)] = &[
        ("translatableAttributes", "translatable-attributes"),
        ("frontMatterFields", "front-matter-fields"),
        ("transModule", "trans-module"),
        ("runtimeModule", "runtime-module"),
        ("ignoreDirective", "ignore-directive"),
        ("includeSourceMetadata", "include-source-metadata"),
        ("extractSlugs", "extract-slugs"),
    ];
    const MDX_KEYS: &[&str] = &[
        "framework",
        "translatable-attributes",
        "translatable_attributes",
        "front-matter-fields",
        "front_matter_fields",
        "trans-module",
        "trans_module",
        "runtime-module",
        "runtime_module",
        "ignore-directive",
        "ignore_directive",
        "include-source-metadata",
        "include_source_metadata",
        "extract-slugs",
        "extract_slugs",
    ];
    const CATALOG_CAMEL_CASE_KEYS: &[(&str, &str)] = &[("sourceLocale", "source-locale")];
    const CATALOG_KEYS: &[&str] = &[
        "path",
        "format",
        "po",
        "source-locale",
        "source_locale",
        "include",
        "exclude",
    ];
    const LINT_KEYS: &[&str] = &["rules"];
    const LINT_RULE_KEYS: &[&str] = &[
        "placeholder-only",
        "empty-component-only",
        "prefer-trans-in-jsx",
        "pseudo-plural",
    ];
    const LINT_RULE_CAMEL_CASE_KEYS: &[(&str, &str)] = &[
        ("placeholderOnly", "placeholder-only"),
        ("emptyComponentOnly", "empty-component-only"),
        ("preferTransInJsx", "prefer-trans-in-jsx"),
        ("pseudoPlural", "pseudo-plural"),
    ];
    const PO_CAMEL_CASE_KEYS: &[(&str, &str)] = &[("lineBreaks", "line-breaks")];
    const PO_KEYS: &[&str] = &["line-breaks", "line_breaks"];

    if let Some(mdx) = value.get("mdx").and_then(serde_json::Value::as_object) {
        for key in REMOVED_MDX_SOURCE_METADATA_KEYS {
            if mdx.contains_key(*key) {
                return invalid(path, &removed_mdx_source_metadata_key_message(key));
            }
        }
        for (camel, kebab) in MDX_CAMEL_CASE_KEYS {
            if mdx.contains_key(*camel) {
                return invalid(
                    path,
                    &format!(
                        "unknown key \"mdx.{camel}\". Palamedes data configs use kebab-case: \"mdx.{kebab}\"."
                    ),
                );
            }
        }
        check_object_keys(mdx, path, "mdx.", MDX_KEYS, false)?;
    }

    if let Some(lint) = value.get("lint").and_then(serde_json::Value::as_object) {
        check_object_keys(lint, path, "lint.", LINT_KEYS, false)?;
        if let Some(rules) = lint.get("rules").and_then(serde_json::Value::as_object) {
            for (camel, kebab) in LINT_RULE_CAMEL_CASE_KEYS {
                if rules.contains_key(*camel) {
                    return invalid(
                        path,
                        &format!(
                            "unknown key \"lint.rules.{camel}\". Palamedes data configs use kebab-case: \"lint.rules.{kebab}\"."
                        ),
                    );
                }
            }
            check_object_keys(rules, path, "lint.rules.", LINT_RULE_KEYS, false)?;
        }
    }

    if let Some(catalogs) = value.get("catalogs").and_then(serde_json::Value::as_array) {
        for (index, catalog) in catalogs.iter().enumerate() {
            let Some(catalog) = catalog.as_object() else {
                continue;
            };
            let field_path = format!("catalogs[{index}].");
            for (camel, kebab) in CATALOG_CAMEL_CASE_KEYS {
                if catalog.contains_key(*camel) {
                    return invalid(
                        path,
                        &format!(
                            "unknown key \"catalogs[{index}].{camel}\". Palamedes data configs use kebab-case: \"catalogs[{index}].{kebab}\"."
                        ),
                    );
                }
            }
            check_object_keys(catalog, path, &field_path, CATALOG_KEYS, false)?;
            if let Some(po) = catalog.get("po").and_then(serde_json::Value::as_object) {
                for (camel, kebab) in PO_CAMEL_CASE_KEYS {
                    if po.contains_key(*camel) {
                        return invalid(
                            path,
                            &format!(
                                "unknown key \"catalogs[{index}].po.{camel}\". Palamedes data configs use kebab-case: \"catalogs[{index}].po.{kebab}\"."
                            ),
                        );
                    }
                }
                check_object_keys(po, path, &format!("catalogs[{index}].po."), PO_KEYS, false)?;
            }
        }
    }

    Ok(())
}

/// The kebab-case spelling a camelCase key should have used, when the key is a
/// known option under a Lingui-style name.
fn camel_case_key_hint(key: &str) -> Option<&'static str> {
    const CAMEL_CASE_KEYS: &[(&str, &str)] = &[
        ("sourceLocale", "source-locale"),
        ("fallbackLocales", "fallback-locales"),
        ("pseudoLocale", "pseudo-locale"),
        ("sourceReferenceRoot", "source-reference-root"),
        ("referenceScopes", "reference-scopes"),
        ("extractThreads", "extract-threads"),
        ("extractCache", "extract-cache"),
    ];

    CAMEL_CASE_KEYS
        .iter()
        .find(|(camel, _)| *camel == key)
        .map(|(_, kebab)| *kebab)
}

/// Top-level keys the loader neither deserializes nor reserves as metadata, in
/// config order.
///
/// Every key that is read anywhere — including `extract-threads` and
/// `extract-cache` — must be listed, or documented options fail as if they were
/// typos. `$schema`, `x-*`, and `.*` are intentionally ignored metadata.
#[cfg(test)]
fn unknown_top_level_keys(value: &serde_json::Value) -> Vec<String> {
    let Some(map) = value.as_object() else {
        return Vec::new();
    };

    map.keys()
        .filter(|key| !DATA_CONFIG_KEYS.contains(&key.as_str()) && !is_data_metadata_key(key))
        .cloned()
        .collect()
}

fn is_data_metadata_key(key: &str) -> bool {
    key == "$schema" || key.starts_with("x-") || key.starts_with('.')
}

impl LoadedConfig {
    /// Options that define the source-analysis result and its cache stamp.
    pub fn analysis_options(&self) -> ExtractCatalogMessagesOptions {
        self.analysis_options_for_source_locale(&self.source_locale)
    }

    /// Source-analysis options scoped to a specific catalog's effective source locale.
    pub fn analysis_options_for_catalog(
        &self,
        catalog: &ConfigCatalog,
    ) -> ExtractCatalogMessagesOptions {
        self.analysis_options_for_source_locale(
            catalog.effective_source_locale(&self.source_locale),
        )
    }

    /// Source-analysis options scoped to an explicit source locale.
    pub fn analysis_options_for_source_locale(
        &self,
        source_locale: &str,
    ) -> ExtractCatalogMessagesOptions {
        ExtractCatalogMessagesOptions {
            source_locale: Some(source_locale.to_owned()),
            reference_scopes: self.reference_scopes,
            mdx: self.mdx.clone(),
            rules: self.lint.rules.clone().into(),
        }
    }

    pub fn artifact_config(&self) -> CatalogArtifactConfig {
        CatalogArtifactConfig {
            root_dir: self.root_dir.to_string_lossy().into_owned(),
            locales: self.locales.clone(),
            source_locale: self.source_locale.clone(),
            fallback_locales: self
                .fallback_locales
                .clone()
                .map(ConfigFallbackLocales::into_core),
            pseudo_locale: self.pseudo_locale.clone(),
            catalogs: self
                .catalogs
                .iter()
                .map(|catalog| CatalogConfig {
                    path: catalog.path.clone(),
                    format: catalog.format,
                    source_locale: catalog.source_locale.clone(),
                })
                .collect(),
        }
    }

    pub fn resolve_catalog_path(
        &self,
        catalog_path: &str,
        locale: &str,
        format: palamedes::PalamedesCatalogFormat,
    ) -> PathBuf {
        palamedes::resolve_catalog_file_path(&self.root_dir, catalog_path, locale, format)
    }

    /// Resolves a catalog path while enforcing both lexical and on-disk symlink
    /// containment inside `self.root_dir`.
    pub fn resolve_contained_catalog_path(
        &self,
        catalog_path: &str,
        locale: &str,
        format: palamedes::PalamedesCatalogFormat,
    ) -> Result<PathBuf, ConfigError> {
        palamedes::resolve_contained_catalog_file_path(&self.root_dir, catalog_path, locale, format)
            .map_err(|error| ConfigError::Invalid {
                path: self.config_path.clone(),
                message: error.to_string(),
            })
    }

    /// Finds the configured catalog a file belongs to.
    ///
    /// Commands that receive a catalog by path rather than by config entry —
    /// a Git merge driver, for one — need this to apply that catalog's output
    /// options. A relative path may be config-root-relative (ordinary CLI
    /// usage), CWD-relative, or worktree-root-relative (`git`'s `%P`), so all
    /// three normalized absolute interpretations are considered. Only exact
    /// configured catalog paths match; ambiguity is an error rather than a
    /// best-effort guess.
    pub fn catalog_for_path(
        &self,
        path: &Path,
        cwd: &Path,
    ) -> Result<Option<&ConfigCatalog>, ConfigError> {
        let candidates = catalog_path_candidates(path, &self.root_dir, cwd);
        let matches = self
            .catalogs
            .iter()
            .enumerate()
            .filter(|(_, catalog)| {
                self.locales.iter().any(|locale| {
                    let configured = normalize_path(&self.resolve_catalog_path(
                        &catalog.path,
                        locale,
                        catalog.format,
                    ));
                    candidates.contains(&configured)
                })
            })
            .map(|(index, _)| index)
            .collect::<Vec<_>>();

        match matches.as_slice() {
            [] => Ok(None),
            [index] => Ok(self.catalogs.get(*index)),
            indices => Err(ConfigError::AmbiguousCatalogPath {
                path: path.to_path_buf(),
                catalogs: indices
                    .iter()
                    .map(|index| self.catalogs[*index].path.as_str())
                    .collect::<Vec<_>>()
                    .join(", "),
            }),
        }
    }

    pub fn resolve_pattern(&self, pattern: &str) -> PathBuf {
        self.root_dir.join(pattern)
    }
}

impl ConfigFallbackLocales {
    fn into_core(self) -> FallbackLocales {
        match self {
            Self::Shared(value) => FallbackLocales::Shared(value),
            Self::PerLocale(value) => FallbackLocales::PerLocale(value),
        }
    }
}

fn resolve_config_path(cwd: &Path, explicit_path: Option<&Path>) -> Result<PathBuf, ConfigError> {
    let cwd = absolutize(cwd);
    if let Some(path) = explicit_path {
        let resolved = absolutize_from(&cwd, path);
        if resolved.is_file() {
            return Ok(resolved);
        }
        return Err(ConfigError::MissingExplicit { path: resolved });
    }

    let mut current = cwd;
    let mut js_config: Option<PathBuf> = None;
    loop {
        for name in CONFIG_FILENAMES {
            let candidate = current.join(name);
            if candidate.is_file() {
                return Ok(candidate);
            }
        }
        if js_config.is_none() {
            for name in JS_CONFIG_FILENAMES {
                let candidate = current.join(name);
                if candidate.is_file() {
                    js_config = Some(candidate);
                    break;
                }
            }
        }

        let Some(parent) = current.parent() else {
            return Err(not_found(js_config));
        };
        if parent == current {
            return Err(not_found(js_config));
        }
        current = parent.to_path_buf();
    }
}

fn not_found(js_config: Option<PathBuf>) -> ConfigError {
    match js_config {
        Some(path) => ConfigError::JsConfigUnsupported { path },
        None => ConfigError::NotFound,
    }
}

fn normalize_config(raw: RawConfig, config_path: PathBuf) -> Result<LoadedConfig, ConfigError> {
    let root_dir = config_path
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(|| PathBuf::from("."));
    let source_reference_root =
        resolve_source_reference_root(raw.source_reference_root.as_deref(), &root_dir);

    Ok(LoadedConfig {
        config_path,
        root_dir,
        source_reference_root,
        reference_scopes: raw.reference_scopes,
        locales: raw.locales,
        source_locale: raw.source_locale,
        fallback_locales: raw.fallback_locales,
        pseudo_locale: raw.pseudo_locale,
        catalogs: raw.catalogs,
        mdx: raw.mdx,
        lint: raw.lint,
        extract_threads: raw.extract_threads,
        extract_cache: raw.extract_cache,
        plugins: raw.plugins,
        config_raw_bytes: None,
    })
}

const fn default_reference_scopes() -> bool {
    true
}

fn validate_config(raw: &RawConfig, path: &Path) -> Result<(), ConfigError> {
    if raw.locales.is_empty() {
        return invalid(path, "\"locales\" must contain at least one locale.");
    }
    if raw.locales.iter().any(|locale| locale.trim().is_empty()) {
        return invalid(path, "\"locales\" must contain only non-empty strings.");
    }
    for locale in &raw.locales {
        if !palamedes::is_valid_locale(locale) {
            return invalid(
                path,
                &format!(
                    "\"locales\" entry \"{locale}\" is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators."
                ),
            );
        }
    }
    if raw.source_locale.trim().is_empty() {
        return invalid(path, "\"source-locale\" must be a non-empty string.");
    }
    if !palamedes::is_valid_locale(&raw.source_locale) {
        return invalid(
            path,
            &format!(
                "\"source-locale\" (\"{}\") is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators.",
                raw.source_locale
            ),
        );
    }
    if !raw
        .locales
        .iter()
        .any(|locale| locale == &raw.source_locale)
    {
        return invalid(path, "\"source-locale\" must be listed in \"locales\".");
    }
    if raw.catalogs.is_empty() {
        return invalid(path, "\"catalogs\" must contain at least one catalog.");
    }
    for (index, plugin) in raw.plugins.iter().enumerate() {
        if plugin.specifier().trim().is_empty() {
            return invalid(
                path,
                &format!(
                    "\"plugins[{index}]\" must contain a non-empty package or path specifier."
                ),
            );
        }
    }
    for (index, catalog) in raw.catalogs.iter().enumerate() {
        if catalog.format != PalamedesCatalogFormat::Po && catalog.po.is_some() {
            return invalid(
                path,
                &format!(
                    "\"catalogs[{index}].po\" can only be used when the catalog format is \"po\"."
                ),
            );
        }
    }
    if let Some(pseudo_locale) = &raw.pseudo_locale {
        if !palamedes::is_valid_locale(pseudo_locale) {
            return invalid(
                path,
                &format!(
                    "\"pseudo-locale\" (\"{pseudo_locale}\") is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators."
                ),
            );
        }
        if pseudo_locale == &raw.source_locale {
            return invalid(path, "\"source-locale\" must not equal \"pseudo-locale\".");
        }
        // Documented behavior: a pseudo-locale outside `locales` is ignored.
        // Make the ignore visible instead of silent.
        if !raw.locales.iter().any(|locale| locale == pseudo_locale) {
            eprintln!(
                "Warning: \"pseudo-locale\" ({pseudo_locale}) is not listed in \"locales\" and will be ignored ({}).",
                path.display()
            );
        }
    }
    match &raw.fallback_locales {
        Some(ConfigFallbackLocales::Shared(fallbacks)) => {
            for fallback in fallbacks {
                if !raw.locales.iter().any(|locale| locale == fallback) {
                    return invalid(
                        path,
                        &format!(
                            "\"fallback-locales\" entry \"{fallback}\" must be listed in \"locales\"."
                        ),
                    );
                }
            }
        }
        Some(ConfigFallbackLocales::PerLocale(map)) => {
            for (key, fallbacks) in map {
                if key != "default" && !raw.locales.iter().any(|locale| locale == key) {
                    return invalid(
                        path,
                        &format!(
                            "\"fallback-locales\" key \"{key}\" must be \"default\" or listed in \"locales\"."
                        ),
                    );
                }
                for fallback in fallbacks {
                    if !raw.locales.iter().any(|locale| locale == fallback) {
                        return invalid(
                            path,
                            &format!(
                                "\"fallback-locales.{key}\" entry \"{fallback}\" must be listed in \"locales\"."
                            ),
                        );
                    }
                }
            }
        }
        None => {}
    }
    for (index, catalog) in raw.catalogs.iter().enumerate() {
        if catalog.path.trim().is_empty() {
            return invalid(
                path,
                &format!("\"catalogs[{index}].path\" must be non-empty."),
            );
        }
        if let Err(reason) = palamedes::validate_catalog_path_pattern(&catalog.path) {
            return invalid(
                path,
                &format!(
                    "\"catalogs[{index}].path\" (\"{}\") is invalid: {reason}.",
                    catalog.path
                ),
            );
        }
        if catalog.include.is_empty() {
            return invalid(
                path,
                &format!("\"catalogs[{index}].include\" must contain at least one pattern."),
            );
        }
        if let Some(source_locale) = &catalog.source_locale {
            if source_locale.trim().is_empty() {
                return invalid(
                    path,
                    &format!("\"catalogs[{index}].source-locale\" must be a non-empty string."),
                );
            }
            if !palamedes::is_valid_locale(source_locale) {
                return invalid(
                    path,
                    &format!(
                        "\"catalogs[{index}].source-locale\" (\"{source_locale}\") is not a valid locale identifier. Use only ASCII letters, digits, '-', '_', or '.', without leading/trailing dots, '..', or path separators."
                    ),
                );
            }
            if !raw.locales.iter().any(|locale| locale == source_locale) {
                return invalid(
                    path,
                    &format!("\"catalogs[{index}].source-locale\" must be listed in \"locales\"."),
                );
            }
            if raw.pseudo_locale.as_deref() == Some(source_locale.as_str()) {
                return invalid(
                    path,
                    &format!(
                        "\"catalogs[{index}].source-locale\" must not equal \"pseudo-locale\"."
                    ),
                );
            }
        }
    }
    if raw
        .mdx
        .translatable_attributes
        .iter()
        .chain(&raw.mdx.front_matter_fields)
        .any(|name| name.trim().is_empty())
    {
        return invalid(
            path,
            "\"mdx\" attribute and front-matter field names must be non-empty strings.",
        );
    }
    if raw.mdx.ignore_directive.trim().is_empty() {
        return invalid(path, "\"mdx.ignore-directive\" must be non-empty.");
    }
    for (field, value) in [
        ("trans-module", raw.mdx.trans_module.as_deref()),
        ("runtime-module", raw.mdx.runtime_module.as_deref()),
    ] {
        if value.is_some_and(|value| value.trim().is_empty()) {
            return invalid(path, &format!("\"mdx.{field}\" must be non-empty."));
        }
    }
    Ok(())
}

fn invalid<T>(path: &Path, message: &str) -> Result<T, ConfigError> {
    Err(ConfigError::Invalid {
        path: path.to_path_buf(),
        message: message.to_owned(),
    })
}

fn resolve_source_reference_root(value: Option<&str>, root_dir: &Path) -> PathBuf {
    match value {
        None | Some("git") => find_git_root(root_dir).unwrap_or_else(|| root_dir.to_path_buf()),
        Some("config") | Some("lingui") => root_dir.to_path_buf(),
        Some(custom) => absolutize_from(root_dir, Path::new(custom)),
    }
}

fn find_git_root(start_dir: &Path) -> Option<PathBuf> {
    let mut current = start_dir.to_path_buf();
    loop {
        if current.join(".git").exists() {
            return Some(current);
        }
        let parent = current.parent()?;
        if parent == current {
            return None;
        }
        current = parent.to_path_buf();
    }
}

fn catalog_path_candidates(path: &Path, config_root: &Path, cwd: &Path) -> Vec<PathBuf> {
    if path.is_absolute() {
        return vec![normalize_path(path)];
    }

    let mut candidates = vec![
        normalize_path(&config_root.join(path)),
        normalize_path(&cwd.join(path)),
    ];
    if let Some(git_root) = find_git_root(config_root) {
        candidates.push(normalize_path(&git_root.join(path)));
    }
    candidates.sort();
    candidates.dedup();
    candidates
}

/// Normalizes separators and dot components without resolving symlinks or
/// requiring the supplied path to exist. Merge drivers must accept `%P` while
/// Git is operating on temporary files, and canonicalizing would make that
/// path-dependent operation both lossy and unreliable.
fn normalize_path(path: &Path) -> PathBuf {
    let portable = path.to_string_lossy().replace('\\', "/");
    let path = Path::new(&portable);
    let is_absolute = path.is_absolute();
    let mut normalized = PathBuf::new();
    for component in path.components() {
        match component {
            Component::Prefix(prefix) => normalized.push(prefix.as_os_str()),
            Component::RootDir => normalized.push(Path::new(std::path::MAIN_SEPARATOR_STR)),
            Component::CurDir => {}
            Component::ParentDir => {
                if !normalized.pop() && !is_absolute {
                    normalized.push("..");
                }
            }
            Component::Normal(part) => normalized.push(part),
        }
    }
    normalized
}

fn absolutize(path: &Path) -> PathBuf {
    if path.is_absolute() {
        path.to_path_buf()
    } else {
        std::env::current_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
            .join(path)
    }
}

fn absolutize_from(base: &Path, path: &Path) -> PathBuf {
    if path.is_absolute() {
        path.to_path_buf()
    } else {
        base.join(path)
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::{CONFIG_FILENAME, load_config, unknown_top_level_keys};

    #[test]
    fn loads_yaml_config_and_defaults_references_to_git_root() {
        let repo = temp_dir("git-root");
        fs::create_dir(repo.join(".git")).expect("create git marker");
        let app = repo.join("apps/web");
        fs::create_dir_all(&app).expect("create app");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");

        assert_eq!(config.root_dir, app);
        assert_eq!(config.source_reference_root, repo);
        assert!(config.reference_scopes);
        assert_eq!(config.catalogs[0].path, "src/locales/{locale}");
    }

    #[test]
    fn loads_both_mdx_source_metadata_spellings() {
        for key in ["include-source-metadata", "include_source_metadata"] {
            let app = temp_dir("mdx-source-metadata");
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    r#"
locales: [en]
source-locale: en
mdx:
  {key}: true
catalogs:
  - path: src/locales/{{locale}}
    include: [src]
"#
                ),
            )
            .expect("write config");

            let config = load_config(&app, None).expect("load config");

            assert!(config.mdx.include_source_metadata, "{key}");
        }
    }

    #[test]
    fn loads_mdx_extract_slugs_spellings_and_rejects_camel_case() {
        for key in ["extract-slugs", "extract_slugs"] {
            let app = temp_dir("mdx-extract-slugs");
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    r#"
locales: [en]
source-locale: en
mdx:
  {key}: true
catalogs:
  - path: src/locales/{{locale}}
    include: [src]
"#
                ),
            )
            .expect("write config");

            let config = load_config(&app, None).expect("load config");
            assert!(config.mdx.extract_slugs, "{key}");
        }

        let app = temp_dir("mdx-extract-slugs-camel");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
mdx:
  extractSlugs: true
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");
        let error = load_config(&app, None).expect_err("camelCase extractSlugs must fail");
        assert!(
            error.to_string().contains("mdx.extract-slugs"),
            "expected kebab-case hint, got: {error}"
        );
    }

    #[test]
    fn rejects_removed_mdx_source_fallback_keys_with_migration_message() {
        for key in [
            "keep-source-fallbacks",
            "keep_source_fallbacks",
            "keepSourceFallbacks",
        ] {
            let app = temp_dir("mdx-removed-source-fallbacks");
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    r#"
locales: [en]
source-locale: en
mdx:
  {key}: true
catalogs:
  - path: src/locales/{{locale}}
    include: [src]
"#
                ),
            )
            .expect("write config");

            let error = load_config(&app, None).expect_err("removed key must be rejected");

            assert!(
                error.to_string().contains(&format!(
                    "Palamedes v2 renamed mdx.{key} to mdx.include-source-metadata: it only adds diagnostic source metadata. Rename the key; the v2 default is false."
                )),
                "{key}: {error}"
            );
        }
    }

    #[test]
    fn shared_config_key_fixture_covers_serde_fields_and_cli_whitelists() {
        const FIXTURE: &str = include_str!("../../../test-fixtures/config-key-parity.yaml");
        let app = temp_dir("config-key-parity");
        fs::write(app.join(CONFIG_FILENAME), FIXTURE).expect("write config fixture");

        let config = load_config(&app, None).expect("shared fixture must load");
        let value = ::config::Config::builder()
            .add_source(::config::File::from_str(
                FIXTURE,
                ::config::FileFormat::Yaml,
            ))
            .build()
            .expect("parse config fixture")
            .try_deserialize::<serde_json::Value>()
            .expect("deserialize config fixture");

        let mdx_fixture = value
            .get("mdx")
            .and_then(serde_json::Value::as_object)
            .expect("fixture MDX object");
        for field in serde_json::to_value(palamedes::MdxOptions::default())
            .expect("serialize MDX defaults")
            .as_object()
            .expect("MDX defaults object")
            .keys()
        {
            let data_key = camel_case_to_kebab(field);
            assert!(
                mdx_fixture.contains_key(&data_key),
                "shared fixture is missing serde MDX field {data_key}"
            );
        }

        let catalog_fixture = value
            .get("catalogs")
            .and_then(serde_json::Value::as_array)
            .and_then(|catalogs| catalogs.first())
            .and_then(serde_json::Value::as_object)
            .expect("fixture catalog object");
        let catalog = config.catalogs.first().expect("fixture catalog");
        for field in serde_json::to_value(catalog)
            .expect("serialize catalog")
            .as_object()
            .expect("catalog object")
            .keys()
        {
            let data_key = camel_case_to_kebab(field);
            assert!(
                catalog_fixture.contains_key(&data_key),
                "shared fixture is missing serde catalog field {data_key}"
            );
        }
    }

    fn camel_case_to_kebab(value: &str) -> String {
        let mut kebab = String::with_capacity(value.len());
        for character in value.chars() {
            if character.is_ascii_uppercase() {
                kebab.push('-');
                kebab.push(character.to_ascii_lowercase());
            } else {
                kebab.push(character);
            }
        }
        kebab
    }

    #[test]
    fn disables_reference_scopes_from_yaml_config() {
        let app = temp_dir("reference-scopes");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
reference-scopes: false
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");

        assert!(!config.reference_scopes);
    }

    #[test]
    fn loads_kebab_case_source_lint_rule_levels() {
        let app = temp_dir("lint-rules");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
lint:
  rules:
    placeholder-only: error
    empty-component-only: warning
    prefer-trans-in-jsx: off
    pseudo-plural: warning
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");

        assert_eq!(
            config.lint.rules.placeholder_only,
            palamedes::SourceRuleLevel::Error
        );
        assert_eq!(
            config.lint.rules.empty_component_only,
            palamedes::SourceRuleLevel::Warning
        );
        assert_eq!(
            config.lint.rules.prefer_trans_in_jsx,
            palamedes::SourceRuleLevel::Off
        );
        assert_eq!(
            config.lint.rules.pseudo_plural,
            palamedes::SourceRuleLevel::Warning
        );
    }

    #[test]
    fn loads_po_output_options_from_yaml_config() {
        let app = temp_dir("po-options");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
    po:
      line-breaks: "off"
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");
        let po = config.catalogs[0].po.as_ref().expect("PO options");
        assert_eq!(po.line_breaks, palamedes::PoLineBreaks::Off);
    }

    /*
     * A Git merge driver is handed temporary files, so the catalog it is
     * merging can only be identified by the real pathname passed alongside
     * them. Resolution has to work for every locale of every catalog, and has
     * to reject paths that belong to no catalog rather than guessing.
     */
    #[test]
    fn resolves_the_catalog_a_path_belongs_to() {
        let app = temp_dir("catalog-for-path");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
catalogs:
  - path: src/locales/{locale}/messages
    include: [src]
    po:
      line-breaks: "off"
  - path: docs/locales/{locale}
    format: fcl
    include: [docs]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");

        let po_catalog = config
            .catalog_for_path(&app.join("src/locales/de/messages.po"), &app)
            .expect("resolve catalog")
            .expect("catalog for a target locale");
        assert_eq!(po_catalog.path, "src/locales/{locale}/messages");
        assert_eq!(
            po_catalog.po.as_ref().expect("PO options").line_breaks,
            palamedes::PoLineBreaks::Off
        );

        // Relative paths anchor at the config root, which is what a merge
        // driver's `%P` hands over.
        assert!(
            config
                .catalog_for_path(std::path::Path::new("src/locales/en/messages.po"), &app)
                .expect("resolve catalog")
                .is_some()
        );

        assert_eq!(
            config
                .catalog_for_path(&app.join("docs/locales/en.fcl"), &app)
                .expect("resolve catalog")
                .map(|catalog| catalog.path.as_str()),
            Some("docs/locales/{locale}")
        );

        assert!(
            config
                .catalog_for_path(&app.join("src/locales/fr/messages.po"), &app)
                .expect("resolve catalog")
                .is_none()
        );
        assert!(
            config
                .catalog_for_path(&app.join("README.md"), &app)
                .expect("resolve catalog")
                .is_none()
        );
    }

    #[test]
    fn resolves_config_and_git_relative_catalog_paths_without_guessing() {
        let repo = temp_dir("catalog-for-monorepo-path");
        fs::create_dir_all(repo.join(".git")).expect("git root");
        let app = repo.join("apps/web");
        fs::create_dir_all(&app).expect("app root");
        let config_path = app.join(CONFIG_FILENAME);
        fs::write(
            &config_path,
            r#"
locales: [en, de]
source-locale: en
catalogs:
  - path: locales/{locale}
    include: [src]
    po:
      line-breaks: "off"
  - path: admin/locales/{locale}
    include: [admin/src]
"#,
        )
        .expect("write config");

        let config = load_config(&repo, Some(&config_path)).expect("load config");
        let web = "locales/de.po";
        assert_eq!(
            config
                .catalog_for_path(std::path::Path::new(web), &app)
                .expect("config-relative catalog")
                .map(|catalog| catalog.path.as_str()),
            Some("locales/{locale}")
        );
        assert_eq!(
            config
                .catalog_for_path(std::path::Path::new("apps/web/locales/de.po"), &repo)
                .expect("git-relative catalog")
                .map(|catalog| catalog.path.as_str()),
            Some("locales/{locale}")
        );
        assert_eq!(
            config
                .catalog_for_path(
                    &repo.join("apps/web/locales/../locales/de.po"),
                    &repo.join("apps/web/src"),
                )
                .expect("normalized absolute catalog")
                .map(|catalog| catalog.path.as_str()),
            Some("locales/{locale}")
        );
        assert_eq!(
            config
                .catalog_for_path(std::path::Path::new("apps\\web\\locales\\de.po"), &repo)
                .expect("portable separator catalog")
                .map(|catalog| catalog.path.as_str()),
            Some("locales/{locale}")
        );

        assert!(
            config
                .catalog_for_path(
                    std::path::Path::new("apps/web/apps/web/locales/de.po"),
                    &repo,
                )
                .expect("duplicated prefix must not match")
                .is_none()
        );
        assert!(
            config
                .catalog_for_path(std::path::Path::new("outside/locales/de.po"), &repo)
                .expect("outside path must not match")
                .is_none()
        );
    }

    #[test]
    fn rejects_ambiguous_catalog_paths_from_different_relative_roots() {
        let repo = temp_dir("ambiguous-catalog-path");
        fs::create_dir_all(repo.join(".git/apps/web")).expect("git root");
        let app = repo.join("apps/web");
        fs::create_dir_all(&app).expect("app root");
        let config_path = app.join(CONFIG_FILENAME);
        fs::write(
            &config_path,
            r#"
locales: [en]
source-locale: en
catalogs:
  - path: locales/{locale}
    include: [src]
  - path: apps/web/locales/{locale}
    include: [generated]
"#,
        )
        .expect("write config");

        let config = load_config(&repo, Some(&config_path)).expect("load config");
        let error = config
            .catalog_for_path(std::path::Path::new("apps/web/locales/en.po"), &repo)
            .expect_err("different resolution roots must not select a catalog");
        assert!(error.to_string().contains("multiple configured catalogs"));
    }

    /*
     * YAML 1.1 reads a bare `off` as the boolean `false`, YAML 1.2 keeps it a
     * string. The documented spelling is quoted for that reason, but configs
     * written before that are common enough that the bare form has to keep
     * working.
     */
    #[test]
    fn accepts_bare_and_quoted_off_for_line_breaks() {
        for (name, spelling) in [("po-off-bare", "off"), ("po-off-quoted", "\"off\"")] {
            let app = temp_dir(name);
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    r#"
locales: [en]
source-locale: en
catalogs:
  - path: src/locales/{{locale}}
    include: [src]
    po:
      line-breaks: {spelling}
"#
                ),
            )
            .expect("write config");

            let config = load_config(&app, None).expect("load config");
            let po = config.catalogs[0].po.as_ref().expect("PO options");
            assert_eq!(po.line_breaks, palamedes::PoLineBreaks::Off, "{name}");
        }
    }

    #[test]
    fn rejects_invalid_po_output_options() {
        for (name, catalog, expected) in [
            (
                "po-options-fcl",
                "format: fcl\n    po:\n      line-breaks: \"off\"",
                "can only be used when the catalog format is \"po\"",
            ),
            (
                "po-options-unknown-line-breaks",
                "po:\n      line-breaks: wrap",
                "expected `auto` or `off`",
            ),
            (
                "po-options-removed-order-by",
                "po:\n      order-by: collated",
                "order-by",
            ),
        ] {
            let app = temp_dir(name);
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    r#"
locales: [en, de]
source-locale: en
catalogs:
  - path: src/locales/{{locale}}
    include: [src]
    {catalog}
"#
                ),
            )
            .expect("write config");

            let error = load_config(&app, None).expect_err("invalid PO options");
            assert!(error.to_string().contains(expected), "got: {error}");
        }
    }

    #[test]
    fn rejects_camel_case_po_keys_in_data_config() {
        let app = temp_dir("po-options-camel-case");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
    po:
      lineBreaks: "off"
"#,
        )
        .expect("write config");

        let error = load_config(&app, None).expect_err("camelCase PO key must be rejected");
        let message = error.to_string();
        assert!(message.contains("lineBreaks"), "got: {message}");
        assert!(message.contains("line-breaks"), "got: {message}");
    }

    #[test]
    fn rejects_unknown_po_keys_in_data_config() {
        let app = temp_dir("po-options-unknown");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
    po:
      line-break: "off"
"#,
        )
        .expect("write config");

        let error = load_config(&app, None).expect_err("unknown PO key must be rejected");
        assert!(error.to_string().contains("line-break"), "got: {error}");
    }

    #[test]
    fn supports_config_relative_reference_roots() {
        let app = temp_dir("config-root");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
source-reference-root: config
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");

        assert_eq!(config.source_reference_root, app);
    }

    #[test]
    fn supports_toml_config_as_secondary_format() {
        let app = temp_dir("toml-config");
        fs::write(
            app.join("palamedes.toml"),
            r#"
locales = ["en", "de"]
source-locale = "en"
source-reference-root = "config"
reference_scopes = false

[[catalogs]]
path = "src/locales/{locale}"
include = ["src"]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config");

        assert_eq!(config.config_path, app.join("palamedes.toml"));
        assert_eq!(config.source_locale, "en");
        assert_eq!(config.source_reference_root, app);
        assert!(!config.reference_scopes);
    }

    #[test]
    fn loads_binary_plugin_declarations_as_data() {
        let app = temp_dir("plugin-config");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
plugins:
  - "@acme/palamedes-workflows"
  - ["./local-plugin", { mode: strict }]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load config with binary plugins");

        assert_eq!(config.locales, ["en", "de"]);
        assert_eq!(config.catalogs.len(), 1);
        assert_eq!(config.plugins.len(), 2);
        assert_eq!(config.plugins[0].specifier(), "@acme/palamedes-workflows");
        assert_eq!(config.plugins[1].specifier(), "./local-plugin");
        assert_eq!(config.plugins[1].options()["mode"], "strict");
    }

    #[test]
    fn reports_js_configs_with_a_specific_error() {
        let app = temp_dir("js-config");
        fs::write(app.join("palamedes.config.ts"), "export default {}\n").expect("write config");

        let error = load_config(&app, None).expect_err("js config must not load");

        let message = error.to_string();
        assert!(message.contains("palamedes.config.ts"), "got: {message}");
        assert!(
            message.contains("only loads data configs"),
            "got: {message}"
        );
    }

    #[test]
    fn rejects_camel_case_keys_with_a_kebab_case_hint() {
        let app = temp_dir("camel-config");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
pseudoLocale: de
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let error = load_config(&app, None).expect_err("camelCase key must be rejected");

        let message = error.to_string();
        assert!(message.contains("pseudoLocale"), "got: {message}");
        assert!(message.contains("pseudo-locale"), "got: {message}");
    }

    #[test]
    fn rejects_camel_case_mdx_keys_with_a_kebab_case_hint() {
        let app = temp_dir("camel-mdx-config");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
mdx:
  translatableAttributes: [alt, title]
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let error = load_config(&app, None).expect_err("camelCase MDX key must be rejected");

        let message = error.to_string();
        assert!(
            message.contains("mdx.translatableAttributes"),
            "got: {message}"
        );
        assert!(
            message.contains("mdx.translatable-attributes"),
            "got: {message}"
        );
    }

    #[test]
    fn rejects_unknown_nested_config_keys_with_their_paths() {
        for (name, config, expected) in [
            (
                "unknown-mdx-key",
                r#"
locales: [en]
source-locale: en
mdx:
  frontmatter-fields: [title]
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
                "mdx.frontmatter-fields",
            ),
            (
                "unknown-catalog-key",
                r#"
locales: [en]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    includes: [src]
"#,
                "catalogs[0].includes",
            ),
            (
                "unknown-po-key",
                r#"
locales: [en]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
    po:
      line-break: off
"#,
                "catalogs[0].po.line-break",
            ),
            (
                "unknown-lint-rule",
                r#"
locales: [en]
source-locale: en
lint:
  rules:
    placeholder-onyl: error
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
                "lint.rules.placeholder-onyl",
            ),
        ] {
            let app = temp_dir(name);
            fs::write(app.join(CONFIG_FILENAME), config).expect("write config");

            let error = load_config(&app, None).expect_err("unknown nested key must be rejected");
            let message = error.to_string();
            assert!(message.contains(expected), "got: {message}");
            if name == "unknown-po-key" {
                assert!(
                    message.contains("Did you mean \"line-breaks\"?"),
                    "got: {message}"
                );
            }
            if name == "unknown-lint-rule" {
                assert!(
                    message.contains("Did you mean \"placeholder-only\"?"),
                    "got: {message}"
                );
            }
        }
    }

    #[test]
    fn recognizes_documented_extraction_keys() {
        for (threads_key, cache_key) in [
            ("extract-threads", "extract-cache"),
            ("extract_threads", "extract_cache"),
        ] {
            let value = serde_json::json!({
                "locales": ["en", "de"],
                "source-locale": "en",
                threads_key: 2,
                cache_key: false,
                "catalogs": [{ "path": "src/locales/{locale}", "include": ["src"] }],
            });

            assert!(
                unknown_top_level_keys(&value).is_empty(),
                "documented keys must be recognized: {:?}",
                unknown_top_level_keys(&value)
            );
        }

        let value = serde_json::json!({ "locales": ["en"], "mystery": 1 });
        assert_eq!(unknown_top_level_keys(&value), vec!["mystery".to_owned()]);
    }

    #[test]
    fn accepts_reserved_top_level_metadata() {
        let app = temp_dir("config-metadata");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
$schema: https://palamedes.dev/schema.json
x-defaults: &defaults
  owner: localization
.editor:
  folding: true
locales: [en]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("reserved metadata must be ignored");
        assert_eq!(config.locales, vec!["en"]);
    }

    #[test]
    fn rejects_other_unknown_top_level_keys() {
        let app = temp_dir("unknown-config-key");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
mystery: true
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let error = load_config(&app, None).expect_err("unknown key must be rejected");
        assert!(error.to_string().contains("unknown key \"mystery\""));
    }

    #[test]
    fn rejects_camel_case_extraction_keys_with_a_kebab_case_hint() {
        for (camel, kebab, value) in [
            ("extractThreads", "extract-threads", "2"),
            ("extractCache", "extract-cache", "false"),
        ] {
            let app = temp_dir(&format!("camel-{camel}"));
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    r#"
locales: [en, de]
source-locale: en
{camel}: {value}
catalogs:
  - path: src/locales/{{locale}}
    include: [src]
"#
                ),
            )
            .expect("write config");

            let error = load_config(&app, None).expect_err("camelCase key must be rejected");
            let message = error.to_string();
            assert!(message.contains(camel), "got: {message}");
            assert!(message.contains(kebab), "got: {message}");
        }
    }

    #[test]
    fn validates_pseudo_locale_and_fallback_chains_against_locales() {
        let app = temp_dir("pseudo-config");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
pseudo-locale: xx
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        // Documented behavior: an unlisted pseudo-locale is ignored (with a
        // warning), so loading must still succeed.
        load_config(&app, None).expect("unlisted pseudo locale loads with a warning");

        let app = temp_dir("fallback-config");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de]
source-locale: en
fallback-locales:
  de: [fr]
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let error = load_config(&app, None).expect_err("unknown fallback locale must be rejected");
        assert!(error.to_string().contains("\"fr\""), "got: {error}");
    }

    #[test]
    fn accepts_bcp47_dotted_and_underscored_locales() {
        let app = temp_dir("valid-locales");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en, de-DE, zh-Hans, pt.BR, en_US]
source-locale: en
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("valid locales should load");
        assert_eq!(config.locales, ["en", "de-DE", "zh-Hans", "pt.BR", "en_US"]);
    }

    #[test]
    fn rejects_invalid_or_traversing_locales_in_config() {
        for bad_locale in [
            "..",
            ".",
            "../../../tmp/out",
            "en/de",
            r"en\de",
            ".hidden",
            "en.",
            "en..de",
            "-en",
            "en de",
        ] {
            let app = temp_dir("bad-locale");
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    "locales: [en, {bad_locale:?}]\nsource-locale: en\ncatalogs:\n  - path: src/locales/{{locale}}\n    include: [src]\n"
                ),
            )
            .expect("write config");

            let error = load_config(&app, None).expect_err("invalid locale must be rejected");
            assert!(
                error.to_string().contains("not a valid locale identifier"),
                "for {bad_locale:?}, got: {error}"
            );
        }

        let app = temp_dir("bad-pseudo-locale");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
pseudo-locale: "../escape"
catalogs:
  - path: src/locales/{locale}
    include: [src]
"#,
        )
        .expect("write config");
        let error = load_config(&app, None).expect_err("invalid pseudo-locale must be rejected");
        assert!(error.to_string().contains("pseudo-locale"), "got: {error}");
    }

    #[test]
    fn rejects_absolute_and_parent_escaping_catalog_paths() {
        for bad_path in [
            "/tmp/evil/{locale}",
            r"\tmp\evil\{locale}",
            "C:/evil/{locale}",
            "../outside/{locale}",
            "locales/../../outside/{locale}",
            r"locales\..\..\outside\{locale}",
            ".",
            "./",
        ] {
            let app = temp_dir("bad-catalog-path");
            fs::write(
                app.join(CONFIG_FILENAME),
                format!(
                    "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: {bad_path:?}\n    include: [src]\n"
                ),
            )
            .expect("write config");

            let error = load_config(&app, None).expect_err("unsafe catalog path must be rejected");
            assert!(
                error.to_string().contains("catalogs[0].path"),
                "for {bad_path:?}, got: {error}"
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn resolve_contained_catalog_path_rejects_escaping_and_dangling_symlinks() {
        use std::os::unix::fs::symlink;

        let outside = temp_dir("catalog-symlink-outside");
        let app = temp_dir("catalog-symlink-app");
        fs::write(
            app.join(CONFIG_FILENAME),
            r#"
locales: [en]
source-locale: en
catalogs:
  - path: locales/{locale}/messages
    include: [src]
"#,
        )
        .expect("write config");
        let config = load_config(&app, None).expect("load config");

        symlink(&outside, app.join("locales")).expect("symlink locales outside root");
        let error = config
            .resolve_contained_catalog_path(
                &config.catalogs[0].path,
                "en",
                config.catalogs[0].format,
            )
            .expect_err("escaping symlink must be rejected");
        assert!(
            error.to_string().contains("escapes root directory"),
            "got: {error}"
        );

        fs::remove_file(app.join("locales")).expect("remove escaping symlink");
        fs::create_dir_all(app.join("locales/en")).expect("create locale dir");
        symlink(
            outside.join("does-not-exist.po"),
            app.join("locales/en/messages.po"),
        )
        .expect("create dangling symlink");
        let error = config
            .resolve_contained_catalog_path(
                &config.catalogs[0].path,
                "en",
                config.catalogs[0].format,
            )
            .expect_err("dangling symlink must be rejected");
        assert!(
            error.to_string().contains("dangling symlink"),
            "got: {error}"
        );
    }

    #[test]
    fn shared_path_safety_parity_fixture_matches_native_config_validation() {
        const FIXTURE: &str = include_str!("../../../test-fixtures/config-path-safety-parity.json");
        let cases: serde_json::Value =
            serde_json::from_str(FIXTURE).expect("parse path-safety parity fixture");
        let string_list = |key: &str| {
            cases[key]
                .as_array()
                .expect("parity fixture array")
                .iter()
                .map(|entry| entry.as_str().expect("parity fixture string").to_owned())
                .collect::<Vec<_>>()
        };

        let valid_locales = string_list("validLocales");
        let app = temp_dir("parity-valid-locales");
        fs::write(
            app.join("palamedes.json"),
            serde_json::json!({
                "locales": valid_locales,
                "source-locale": "en",
                "catalogs": [{ "path": "locales/{locale}", "include": ["src"] }],
            })
            .to_string(),
        )
        .expect("write valid locales config");
        load_config(&app, None).expect("parity valid locales must load");

        for invalid_locale in string_list("invalidLocales") {
            let app = temp_dir("parity-invalid-locale");
            fs::write(
                app.join("palamedes.json"),
                serde_json::json!({
                    "locales": ["en", invalid_locale],
                    "source-locale": "en",
                    "catalogs": [{ "path": "locales/{locale}", "include": ["src"] }],
                })
                .to_string(),
            )
            .expect("write invalid locale config");
            load_config(&app, None).expect_err("parity invalid locale must be rejected");
        }

        for valid_path in string_list("validCatalogPaths") {
            let app = temp_dir("parity-valid-path");
            fs::write(
                app.join("palamedes.json"),
                serde_json::json!({
                    "locales": ["en"],
                    "source-locale": "en",
                    "catalogs": [{ "path": valid_path, "include": ["src"] }],
                })
                .to_string(),
            )
            .expect("write valid path config");
            load_config(&app, None).expect("parity valid catalog path must load");
        }

        for invalid_path in string_list("invalidCatalogPaths") {
            let app = temp_dir("parity-invalid-path");
            fs::write(
                app.join("palamedes.json"),
                serde_json::json!({
                    "locales": ["en"],
                    "source-locale": "en",
                    "catalogs": [{ "path": invalid_path, "include": ["src"] }],
                })
                .to_string(),
            )
            .expect("write invalid path config");
            load_config(&app, None).expect_err("parity invalid catalog path must be rejected");
        }

        for entry in cases["resourcePathParity"]
            .as_array()
            .expect("resourcePathParity array")
        {
            let pattern = entry["path"].as_str().expect("path");
            let locale = entry["locale"].as_str().expect("locale");
            let format = match entry["format"].as_str().expect("format") {
                "fcl" => palamedes::PalamedesCatalogFormat::Fcl,
                _ => palamedes::PalamedesCatalogFormat::Po,
            };
            let expected_relative = entry["expectedRelative"]
                .as_str()
                .expect("expectedRelative");
            let root = std::path::Path::new("/repo");
            let actual = palamedes::try_resolve_catalog_file_path(root, pattern, locale, format)
                .expect("parity resource path must resolve");
            let expected = expected_relative
                .split('/')
                .fold(root.to_path_buf(), |acc, part| acc.join(part));
            assert_eq!(actual, expected, "parity mismatch for pattern {pattern:?}");
        }
    }

    #[test]
    fn loads_and_validates_per_catalog_source_locale() {
        let app = temp_dir("per-catalog-source-locale-valid");
        fs::write(
            app.join("palamedes.yaml"),
            r#"locales: [en, de, pseudo]
source-locale: en
pseudo-locale: pseudo
catalogs:
  - path: locales/app/{locale}
    include: [src/app]
  - path: locales/blog/{locale}
    source-locale: de
    include: [src/blog]
  - path: locales/notes/{locale}
    source_locale: de
    include: [src/notes]
"#,
        )
        .expect("write config");

        let config = load_config(&app, None).expect("load valid per-catalog source-locale config");
        assert_eq!(config.catalogs[0].source_locale, None);
        assert_eq!(
            config.catalogs[0].effective_source_locale(&config.source_locale),
            "en"
        );
        assert_eq!(config.catalogs[1].source_locale.as_deref(), Some("de"));
        assert_eq!(
            config.catalogs[1].effective_source_locale(&config.source_locale),
            "de"
        );
        assert_eq!(config.catalogs[2].source_locale.as_deref(), Some("de"));

        let artifact = config.artifact_config();
        assert_eq!(artifact.catalogs[0].source_locale, None);
        assert_eq!(artifact.catalogs[1].source_locale.as_deref(), Some("de"));

        let serialized = serde_json::to_value(&config).expect("serialize loaded config");
        assert!(serialized["catalogs"][0].get("sourceLocale").is_none());
        assert_eq!(serialized["catalogs"][1]["sourceLocale"], "de");

        // Rejects camelCase `sourceLocale` inside catalogs in data configs with a kebab-case hint.
        let camel_app = temp_dir("per-catalog-source-locale-camel");
        fs::write(
            camel_app.join("palamedes.yaml"),
            r#"locales: [en, de]
source-locale: en
catalogs:
  - path: locales/blog/{locale}
    sourceLocale: de
    include: [src/blog]
"#,
        )
        .expect("write camel config");
        let error = load_config(&camel_app, None).expect_err("camelCase sourceLocale must fail");
        assert!(
            error.to_string().contains("catalogs[0].sourceLocale")
                && error.to_string().contains("catalogs[0].source-locale"),
            "unexpected error: {error}"
        );

        // Rejects a catalog source-locale that is not listed in locales.
        let unlisted_app = temp_dir("per-catalog-source-locale-unlisted");
        fs::write(
            unlisted_app.join("palamedes.yaml"),
            r#"locales: [en, de]
source-locale: en
catalogs:
  - path: locales/blog/{locale}
    source-locale: fr
    include: [src/blog]
"#,
        )
        .expect("write unlisted config");
        let error = load_config(&unlisted_app, None).expect_err("unlisted source-locale must fail");
        assert!(
            error
                .to_string()
                .contains("\"catalogs[0].source-locale\" must be listed in \"locales\"."),
            "unexpected error: {error}"
        );

        // Rejects a catalog source-locale equal to pseudo-locale.
        let pseudo_app = temp_dir("per-catalog-source-locale-pseudo");
        fs::write(
            pseudo_app.join("palamedes.yaml"),
            r#"locales: [en, de, pseudo]
source-locale: en
pseudo-locale: pseudo
catalogs:
  - path: locales/blog/{locale}
    source-locale: pseudo
    include: [src/blog]
"#,
        )
        .expect("write pseudo config");
        let error =
            load_config(&pseudo_app, None).expect_err("pseudo-locale as catalog source must fail");
        assert!(
            error
                .to_string()
                .contains("\"catalogs[0].source-locale\" must not equal \"pseudo-locale\"."),
            "unexpected error: {error}"
        );

        // Rejects top-level source-locale equal to pseudo-locale.
        let top_pseudo_app = temp_dir("top-source-locale-pseudo");
        fs::write(
            top_pseudo_app.join("palamedes.yaml"),
            r#"locales: [en, pseudo]
source-locale: pseudo
pseudo-locale: pseudo
catalogs:
  - path: locales/{locale}
    include: [src]
"#,
        )
        .expect("write top pseudo config");
        let error =
            load_config(&top_pseudo_app, None).expect_err("pseudo-locale as top source must fail");
        assert!(
            error
                .to_string()
                .contains("\"source-locale\" must not equal \"pseudo-locale\"."),
            "unexpected error: {error}"
        );

        // Rejects empty and invalid locale identifiers on catalogs.
        for bad in ["", "../escape"] {
            let bad_app = temp_dir("per-catalog-source-locale-invalid");
            fs::write(
                bad_app.join("palamedes.json"),
                serde_json::json!({
                    "locales": ["en", "de"],
                    "source-locale": "en",
                    "catalogs": [{
                        "path": "locales/{locale}",
                        "source-locale": bad,
                        "include": ["src"]
                    }]
                })
                .to_string(),
            )
            .expect("write bad config");
            let error =
                load_config(&bad_app, None).expect_err("invalid catalog source-locale must fail");
            assert!(
                error.to_string().contains("catalogs[0].source-locale"),
                "unexpected error for {bad:?}: {error}"
            );
        }
    }

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let id = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock")
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("palamedes-cli-{name}-{id}"));
        fs::create_dir_all(&dir).expect("create temp dir");
        dir
    }
}

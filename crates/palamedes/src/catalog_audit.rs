use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use ferrocat::{
    CatalogAuditIcuOptions, CatalogAuditOptions, CatalogMessage, EffectiveTranslationRef,
    NormalizedParsedCatalog, ParseCatalogOptions, parse_catalog_for_review,
};
use ferrocat_po::audit_catalogs as ferrocat_audit_catalogs;
use serde::{Deserialize, Serialize};

use crate::contained_fs::read_optional_contained_catalog_file;
use crate::diagnostic::{CatalogDiagnosticSeverity, CatalogDiagnosticSourceKey};
use crate::error::{PalamedesError, PalamedesResult};
use crate::icu_compatibility::ParsedSourceIcu;
use crate::icu_text::RUNTIME_ICU_SYNTAX_POLICY;
use crate::message_metadata::MessageMetadataInput;
use crate::route_manifest::{
    ROUTE_SLUG_COLLISION_CODE, ROUTE_SLUG_INVALID_CODE, URL_SLUG_CONTEXT,
    is_reserved_route_segment, normalize_route_slug_key, validate_route_slug,
};

use super::catalog_artifact::{CatalogArtifactConfig, CatalogConfig, resolve_catalog_path};

/// Request for auditing configured catalogs.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogAuditRequest {
    /// Catalog configuration used to resolve files and locales.
    pub config: CatalogArtifactConfig,
    /// Optional target locale filter. Defaults to all non-source locales.
    #[serde(default)]
    pub locales: Vec<String>,
    /// Optional check overrides. Missing fields keep Ferrocat defaults.
    #[serde(default)]
    pub checks: CatalogAuditCheckOptions,
    /// Optional source-side semantic metadata records.
    #[serde(default)]
    pub metadata: Vec<MessageMetadataInput>,
}

/// Optional catalog audit check overrides.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogAuditCheckOptions {
    /// Check that target locales cover active source messages.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub completeness: Option<bool>,
    /// Check for active target messages that are not active in the source catalog.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extra_messages: Option<bool>,
    /// Validate active source and target message strings as ICU MessageFormat v1.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icu_syntax: Option<bool>,
    /// Compare target ICU structure against source ICU structure.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icu_compatibility: Option<bool>,
    /// Validate source-side semantic message metadata.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub semantic_metadata: Option<bool>,
    /// Report obsolete entries.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub obsolete_entries: Option<bool>,
    /// Report entries carrying a fuzzy review marker.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fuzzy_flags: Option<bool>,
    /// Optional, source-aware review warnings for target text. Disabled by default.
    #[serde(default)]
    pub target_text: crate::TargetTextCheckOptions,
}

/// Aggregate catalog audit result.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogAuditResult {
    /// Aggregate audit counters.
    pub summary: CatalogAuditSummary,
    /// Diagnostics found by the audit.
    pub diagnostics: Vec<CatalogAuditDiagnostic>,
}

/// Summary counters for a catalog audit.
#[derive(Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogAuditSummary {
    /// Active source messages considered expected by the audit.
    pub source_messages: usize,
    /// Target locales audited.
    pub target_locales: usize,
    /// Total diagnostics emitted.
    pub diagnostics: usize,
    /// Error diagnostics emitted.
    pub errors: usize,
    /// Warning diagnostics emitted.
    pub warnings: usize,
    /// Informational diagnostics emitted.
    pub infos: usize,
}

/// One machine-readable catalog audit diagnostic.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogAuditDiagnostic {
    /// Severity for the diagnostic.
    pub severity: CatalogDiagnosticSeverity,
    /// Stable machine-readable diagnostic code.
    pub code: String,
    /// Human-readable explanation of the condition.
    pub message: String,
    /// Catalog path associated with this diagnostic.
    pub catalog_path: String,
    /// Locale associated with the diagnostic, when known.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
    /// Source identity associated with the diagnostic, when applicable.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_key: Option<CatalogDiagnosticSourceKey>,
    /// Argument, selector, tag, locale, or field name associated with the diagnostic.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// UTF-8 byte range in the decoded target value, when a target-text check emitted it.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub span: Option<crate::TargetTextSpan>,
}

pub(crate) struct LoadedAuditCatalog {
    pub(crate) catalog: NormalizedParsedCatalog,
}

/// Audits configured catalogs with Ferrocat catalog QA checks.
///
/// # Errors
///
/// Returns an error when a catalog file cannot be read or parsed.
pub fn audit_catalogs(request: CatalogAuditRequest) -> PalamedesResult<CatalogAuditResult> {
    let metadata = request
        .metadata
        .into_iter()
        .map(ferrocat::MessageMetadataInput::from)
        .collect::<Vec<_>>();
    let mut result = CatalogAuditResult {
        summary: CatalogAuditSummary::default(),
        diagnostics: Vec::new(),
    };
    let mut route_slug_tracker = RouteSlugCollisionTracker::default();

    for catalog in &request.config.catalogs {
        let source_locale = catalog.effective_source_locale(&request.config.source_locale);
        let target_locales =
            target_locales_for_source(&request.config, &request.locales, source_locale);
        let loaded = load_audit_catalogs(&request.config, catalog, &target_locales)?;
        let catalogs = loaded
            .iter()
            .map(|entry| &entry.catalog)
            .collect::<Vec<_>>();
        let locale_refs = target_locales
            .iter()
            .map(String::as_str)
            .collect::<Vec<_>>();
        let icu_options =
            CatalogAuditIcuOptions::new().with_syntax_policy(RUNTIME_ICU_SYNTAX_POLICY);
        // Share compatibility with patch writeback below; Ferrocat owns the other audit checks.
        let options = CatalogAuditOptions::new(source_locale)
            .with_locales(&locale_refs)
            .with_metadata(&metadata)
            .with_checks(
                request
                    .checks
                    .to_ferrocat_checks()
                    .with_icu_compatibility(false),
            )
            .with_icu_options(icu_options);
        let report = ferrocat_audit_catalogs(&catalogs, &options).map_err(PalamedesError::from)?;
        add_summary(&mut result.summary, &report.summary);

        let paths_by_locale = paths_by_locale(&request.config, catalog)?;
        let source_path = source_catalog_path(&request.config, catalog)?;
        for diagnostic in report.diagnostics {
            let locale = diagnostic
                .source_key
                .as_ref()
                .and_then(|source_key| source_key.locale.clone())
                .or_else(|| {
                    diagnostic_locale_from_name(
                        diagnostic.code.as_ref(),
                        diagnostic.name.as_deref(),
                    )
                });
            let catalog_path = locale
                .as_deref()
                .and_then(|locale| paths_by_locale.get(locale))
                .cloned()
                .unwrap_or_else(|| source_path.clone());
            result.diagnostics.push(CatalogAuditDiagnostic {
                severity: diagnostic.severity.into(),
                code: diagnostic.code.to_string(),
                message: diagnostic.message,
                catalog_path: catalog_path.to_string_lossy().into_owned(),
                locale,
                source_key: diagnostic
                    .source_key
                    .map(|source_key| CatalogDiagnosticSourceKey {
                        message: source_key.msgid,
                        context: source_key.msgctxt,
                    }),
                name: diagnostic.name,
                span: None,
            });
        }
        add_target_text_diagnostics(
            &loaded,
            source_locale,
            &target_locales,
            &paths_by_locale,
            request.checks.target_text,
            &mut result,
        );
        if request.checks.icu_compatibility.unwrap_or(true) {
            add_icu_compatibility_diagnostics(
                &loaded,
                source_locale,
                &target_locales,
                &paths_by_locale,
                &mut result,
            );
        }
        add_route_slug_diagnostics(
            &loaded,
            source_locale,
            &target_locales,
            &request.locales,
            &paths_by_locale,
            &mut route_slug_tracker,
            &mut result,
        );
    }

    Ok(result)
}

#[derive(Default)]
struct RouteSlugCollisionTracker {
    seen_by_locale: BTreeMap<String, BTreeMap<String, String>>,
}

fn add_route_slug_diagnostics(
    loaded: &[LoadedAuditCatalog],
    source_locale: &str,
    target_locales: &[String],
    requested_locales: &[String],
    paths_by_locale: &BTreeMap<String, PathBuf>,
    tracker: &mut RouteSlugCollisionTracker,
    result: &mut CatalogAuditResult,
) {
    let has_route_slugs = loaded.iter().any(|entry| {
        entry.catalog.iter().any(|message| {
            message.obsolete.is_none() && message.msgctxt.as_deref() == Some(URL_SLUG_CONTEXT)
        })
    });
    if !has_route_slugs {
        return;
    }

    let mut locales_to_check = Vec::with_capacity(target_locales.len() + 1);
    if requested_locales.is_empty()
        || requested_locales
            .iter()
            .any(|locale| locale == source_locale)
    {
        locales_to_check.push(source_locale.to_owned());
    }
    for locale in target_locales {
        if !locales_to_check.contains(locale) {
            locales_to_check.push(locale.clone());
        }
    }
    locales_to_check.sort();

    for locale in locales_to_check {
        let Some(entry) = loaded.iter().find(|entry| {
            entry.catalog.parsed_catalog().locale.as_deref() == Some(locale.as_str())
        }) else {
            continue;
        };
        let Some(path) = paths_by_locale.get(&locale) else {
            continue;
        };
        let catalog_path = path.to_string_lossy().into_owned();

        let mut slug_messages = entry
            .catalog
            .iter()
            .filter(|message| {
                message.obsolete.is_none() && message.msgctxt.as_deref() == Some(URL_SLUG_CONTEXT)
            })
            .collect::<Vec<_>>();
        slug_messages.sort_by(|left, right| left.msgid.cmp(&right.msgid));

        let seen = tracker.seen_by_locale.entry(locale.clone()).or_default();
        for message in slug_messages {
            let translation = singular_translation(message).filter(|value| !value.is_empty());
            // A reserved segment breaks the manifest even while it's untranslated.
            let Some(value) = translation.or_else(|| {
                is_reserved_route_segment(&message.msgid).then_some(message.msgid.as_str())
            }) else {
                continue;
            };

            if let Err(reason) = validate_route_slug(&message.msgid, value) {
                result.summary.diagnostics += 1;
                result.summary.errors += 1;
                result.diagnostics.push(CatalogAuditDiagnostic {
                    severity: CatalogDiagnosticSeverity::Error,
                    code: ROUTE_SLUG_INVALID_CODE.to_owned(),
                    message: format!(
                        "Translated URL slug \"{value}\" in locale \"{locale}\" is invalid: {reason}."
                    ),
                    catalog_path: catalog_path.clone(),
                    locale: Some(locale.clone()),
                    source_key: Some(CatalogDiagnosticSourceKey {
                        message: message.msgid.clone(),
                        context: message.msgctxt.clone(),
                    }),
                    name: Some(value.to_owned()),
                    span: None,
                });
            }

            let normalized = normalize_route_slug_key(value);
            if normalized.is_empty() {
                continue;
            }
            if let Some(first_msgid) = seen.get(&normalized) {
                if first_msgid != &message.msgid {
                    result.summary.diagnostics += 1;
                    result.summary.errors += 1;
                    result.diagnostics.push(CatalogAuditDiagnostic {
                        severity: CatalogDiagnosticSeverity::Error,
                        code: ROUTE_SLUG_COLLISION_CODE.to_owned(),
                        message: format!(
                            "Translated URL slug \"{value}\" in locale \"{locale}\" collides with another URL Slug entry (\"{first_msgid}\")."
                        ),
                        catalog_path: catalog_path.clone(),
                        locale: Some(locale.clone()),
                        source_key: Some(CatalogDiagnosticSourceKey {
                            message: message.msgid.clone(),
                            context: message.msgctxt.clone(),
                        }),
                        name: Some(normalized),
                        span: None,
                    });
                }
            } else {
                seen.insert(normalized, message.msgid.clone());
            }
        }
    }
}

fn add_icu_compatibility_diagnostics(
    loaded: &[LoadedAuditCatalog],
    source_locale: &str,
    target_locales: &[String],
    paths_by_locale: &BTreeMap<String, PathBuf>,
    result: &mut CatalogAuditResult,
) {
    let Some(source_catalog) = loaded
        .iter()
        .find(|loaded| loaded.catalog.parsed_catalog().locale.as_deref() == Some(source_locale))
        .map(|loaded| &loaded.catalog)
    else {
        return;
    };

    let targets: Vec<(&String, &NormalizedParsedCatalog, &PathBuf)> = target_locales
        .iter()
        .filter_map(|target_locale| {
            let target_catalog = loaded
                .iter()
                .find(|loaded| {
                    loaded.catalog.parsed_catalog().locale.as_deref()
                        == Some(target_locale.as_str())
                })
                .map(|loaded| &loaded.catalog)?;
            let target_path = paths_by_locale.get(target_locale)?;
            Some((target_locale, target_catalog, target_path))
        })
        .collect();
    if targets.is_empty() {
        return;
    }

    // Parse each active source ICU message once per catalog instead of once
    // per target locale. Malformed source messages are reported by Ferrocat's
    // syntax audit and skipped here.
    let parsed_sources: Vec<(&CatalogMessage, ParsedSourceIcu)> = source_catalog
        .iter()
        .filter(|source_message| source_message.obsolete.is_none())
        .filter_map(|source_message| {
            ParsedSourceIcu::parse(&source_message.msgid)
                .ok()
                .map(|icu| (source_message, icu))
        })
        .collect();

    for (target_locale, target_catalog, target_path) in targets {
        let target_path_display = target_path.to_string_lossy().into_owned();
        for (source_message, parsed_source) in &parsed_sources {
            let Some(target_message) = target_catalog
                .get_by_parts(&source_message.msgid, source_message.msgctxt.as_deref())
                .filter(|message| message.obsolete.is_none())
            else {
                continue;
            };
            let Some(target_value) = singular_translation(target_message)
                .filter(|translation| !translation.trim().is_empty())
            else {
                continue;
            };
            let Ok(diagnostics) = parsed_source.compare_translation(target_value) else {
                // Ferrocat's syntax audit reports malformed target messages.
                continue;
            };
            for diagnostic in diagnostics {
                result.summary.diagnostics += 1;
                match diagnostic.severity {
                    ferrocat::IcuDiagnosticSeverity::Error => result.summary.errors += 1,
                    ferrocat::IcuDiagnosticSeverity::Warning => result.summary.warnings += 1,
                    ferrocat::IcuDiagnosticSeverity::Info => result.summary.infos += 1,
                }
                result.diagnostics.push(CatalogAuditDiagnostic {
                    severity: diagnostic.severity.into(),
                    code: diagnostic.code.to_string(),
                    message: diagnostic.message,
                    catalog_path: target_path_display.clone(),
                    locale: Some(target_locale.clone()),
                    source_key: Some(CatalogDiagnosticSourceKey {
                        message: source_message.msgid.clone(),
                        context: source_message.msgctxt.clone(),
                    }),
                    name: diagnostic.name,
                    span: None,
                });
            }
        }
    }
}

fn add_target_text_diagnostics(
    loaded: &[LoadedAuditCatalog],
    source_locale: &str,
    target_locales: &[String],
    paths_by_locale: &BTreeMap<String, PathBuf>,
    checks: crate::TargetTextCheckOptions,
    result: &mut CatalogAuditResult,
) {
    if !checks.boundary_whitespace && !checks.metadata_leakage {
        return;
    }
    let Some(source) = loaded
        .iter()
        .find(|loaded| loaded.catalog.parsed_catalog().locale.as_deref() == Some(source_locale))
    else {
        return;
    };
    for locale in target_locales {
        let Some(target) = loaded
            .iter()
            .find(|loaded| loaded.catalog.parsed_catalog().locale.as_deref() == Some(locale))
        else {
            continue;
        };
        let Some(path) = paths_by_locale.get(locale) else {
            continue;
        };
        for source_message in source.catalog.iter() {
            if source_message.obsolete.is_some() {
                continue;
            }
            let Some(target_message) = target
                .catalog
                .get_by_parts(&source_message.msgid, source_message.msgctxt.as_deref())
                .filter(|message| message.obsolete.is_none())
            else {
                continue;
            };
            let Some(value) =
                singular_translation(target_message).filter(|value| !value.is_empty())
            else {
                continue;
            };
            for warning in
                crate::target_text::check_target_text(&source_message.msgid, value, checks)
            {
                result.summary.diagnostics += 1;
                result.summary.warnings += 1;
                result.diagnostics.push(CatalogAuditDiagnostic {
                    severity: CatalogDiagnosticSeverity::Warning,
                    code: warning.code.to_owned(),
                    message: warning.message.to_owned(),
                    catalog_path: path.to_string_lossy().into_owned(),
                    locale: Some(locale.clone()),
                    source_key: Some(CatalogDiagnosticSourceKey {
                        message: source_message.msgid.clone(),
                        context: source_message.msgctxt.clone(),
                    }),
                    name: None,
                    span: Some(warning.span),
                });
            }
        }
    }
}

fn singular_translation(message: &CatalogMessage) -> Option<&str> {
    match message.effective_translation() {
        EffectiveTranslationRef::Singular(value) => Some(value),
        EffectiveTranslationRef::Plural(_) => None,
    }
}

impl CatalogAuditCheckOptions {
    fn to_ferrocat_checks(&self) -> ferrocat::CatalogAuditChecks {
        let mut checks = ferrocat::CatalogAuditChecks::default();
        if let Some(value) = self.completeness {
            checks.completeness = value;
        }
        if let Some(value) = self.extra_messages {
            checks.extra_messages = value;
        }
        if let Some(value) = self.icu_syntax {
            checks.icu_syntax = value;
        }
        if let Some(value) = self.icu_compatibility {
            checks.icu_compatibility = value;
        }
        if let Some(value) = self.semantic_metadata {
            checks.semantic_metadata = value;
        }
        if let Some(value) = self.obsolete_entries {
            checks.obsolete_entries = value;
        }
        if let Some(value) = self.fuzzy_flags {
            checks.fuzzy_flags = value;
        }
        checks
    }
}

pub(crate) fn target_locales_for_source(
    config: &CatalogArtifactConfig,
    requested: &[String],
    source_locale: &str,
) -> Vec<String> {
    let mut locales = if requested.is_empty() {
        config
            .locales
            .iter()
            .filter(|locale| locale.as_str() != source_locale)
            .cloned()
            .collect::<Vec<_>>()
    } else {
        requested
            .iter()
            .filter(|locale| locale.as_str() != source_locale)
            .cloned()
            .collect::<Vec<_>>()
    };

    locales.sort();
    locales.dedup();
    locales
}

pub(crate) fn load_audit_catalogs(
    config: &CatalogArtifactConfig,
    catalog: &CatalogConfig,
    target_locales: &[String],
) -> PalamedesResult<Vec<LoadedAuditCatalog>> {
    let source_locale = catalog.effective_source_locale(&config.source_locale);
    let mut locales = vec![source_locale.to_owned()];
    for locale in target_locales {
        if !locales.contains(locale) {
            locales.push(locale.clone());
        }
    }

    let root_dir = Path::new(&config.root_dir);
    let mut loaded = Vec::new();
    for locale in locales {
        let path = resolve_catalog_path(config, catalog, &locale)?;
        let Some(content) = read_optional_contained_catalog_file(root_dir, &path)? else {
            continue;
        };
        let options = ParseCatalogOptions::new(&content, source_locale)
            .with_locale(locale.as_str())
            .with_mode(catalog.format.ferrocat_mode());

        let catalog =
            parse_catalog_for_review(options).map_err(|source| PalamedesError::ParseCatalog {
                path: path.clone(),
                source,
            })?;
        loaded.push(LoadedAuditCatalog { catalog });
    }

    Ok(loaded)
}

fn paths_by_locale(
    config: &CatalogArtifactConfig,
    catalog: &CatalogConfig,
) -> PalamedesResult<BTreeMap<String, PathBuf>> {
    let mut paths = BTreeMap::new();
    for locale in &config.locales {
        paths.insert(
            locale.clone(),
            resolve_catalog_path(config, catalog, locale)?,
        );
    }
    Ok(paths)
}

fn source_catalog_path(
    config: &CatalogArtifactConfig,
    catalog: &CatalogConfig,
) -> PalamedesResult<PathBuf> {
    let source_locale = catalog.effective_source_locale(&config.source_locale);
    resolve_catalog_path(config, catalog, source_locale)
}

fn diagnostic_locale_from_name(code: &str, name: Option<&str>) -> Option<String> {
    match code {
        "catalog.missing_locale" | "catalog.missing_source_locale" => name.map(str::to_owned),
        _ => None,
    }
}

fn add_summary(target: &mut CatalogAuditSummary, summary: &ferrocat::CatalogAuditSummary) {
    target.source_messages += summary.source_messages;
    target.target_locales += summary.target_locales;
    target.diagnostics += summary.diagnostics;
    target.errors += summary.errors;
    target.warnings += summary.warnings;
    target.infos += summary.infos;
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::{CatalogAuditCheckOptions, CatalogAuditRequest, audit_catalogs};
    use crate::{CatalogArtifactConfig, CatalogConfig, PalamedesCatalogFormat};

    #[test]
    fn reports_missing_and_invalid_catalog_entries() {
        let fixture = create_fixture_dir("catalog-audit");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Hello {name}"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Hello {name}"
msgstr "Hallo {firstName}"
"#,
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned(), "es".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(result.summary.errors >= 2);
        assert!(
            result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "icu.missing_argument"
                    && diagnostic.locale.as_deref() == Some("de"))
        );
        assert!(
            result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "catalog.missing_locale"
                    && diagnostic.locale.as_deref() == Some("es"))
        );
    }

    #[test]
    fn reports_changed_argument_occurrences_in_plain_messages() {
        let fixture = create_fixture_dir("catalog-audit-repeated-arguments");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "{count} of {count} sites covered"
msgstr ""

msgid "Owner: {name}"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "{count} of {count} sites covered"
msgstr "{count} Standorte abgedeckt"

msgid "Owner: {name}"
msgstr "{name}, Eigentümer: {name}"
"#,
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        let occurrence_diagnostics = result
            .diagnostics
            .iter()
            .filter(|diagnostic| diagnostic.code == "icu.argument_occurrence_mismatch")
            .collect::<Vec<_>>();
        assert_eq!(occurrence_diagnostics.len(), 2);
        assert!(occurrence_diagnostics.iter().all(|diagnostic| {
            diagnostic.severity == crate::CatalogDiagnosticSeverity::Error
                && diagnostic.locale.as_deref() == Some("de")
        }));
        assert!(occurrence_diagnostics.iter().any(|diagnostic| {
            diagnostic.name.as_deref() == Some("count")
                && diagnostic.message.contains("2 occurrence(s) in the source")
                && diagnostic.message.contains("1 in the translation")
        }));
        assert!(occurrence_diagnostics.iter().any(|diagnostic| {
            diagnostic.name.as_deref() == Some("name")
                && diagnostic.message.contains("1 occurrence(s) in the source")
                && diagnostic.message.contains("2 in the translation")
        }));
    }

    #[test]
    fn deduplicates_and_sorts_explicit_audit_locales() {
        let fixture = create_fixture_dir("catalog-audit-duplicate-locales");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "{count} of {count} sites covered"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "{count} of {count} sites covered"
msgstr "{count} Standorte abgedeckt"
"#,
        )
        .expect("write de");

        let duplicate = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned(), "de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit duplicate locales");
        assert_eq!(duplicate.summary.target_locales, 1);
        assert_eq!(duplicate.summary.errors, 1);
        assert_eq!(
            duplicate
                .diagnostics
                .iter()
                .filter(|diagnostic| diagnostic.code == "icu.argument_occurrence_mismatch")
                .count(),
            1
        );

        let first_order = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec![
                "fr".to_owned(),
                "en".to_owned(),
                "de".to_owned(),
                "de".to_owned(),
            ],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit first locale order");
        let second_order = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec![
                "de".to_owned(),
                "fr".to_owned(),
                "en".to_owned(),
                "de".to_owned(),
            ],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit second locale order");

        assert!(first_order.diagnostics.iter().any(|diagnostic| {
            diagnostic.code == "catalog.missing_locale"
                && diagnostic.locale.as_deref() == Some("fr")
        }));
        assert_eq!(
            audit_signature(&first_order),
            audit_signature(&second_order),
            "explicit locale order must not change the audit result"
        );
    }

    #[test]
    fn allows_argument_occurrence_differences_in_choice_messages() {
        let fixture = create_fixture_dir("catalog-audit-choice-arguments");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "{count, plural, one {{site} is covered} other {{site} and {count} sites are covered}}"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "{count, plural, one {{site} is covered} other {{site} and {count} sites are covered}}"
msgstr "{count, plural, one {Eine Site ist abgedeckt} other {{site} und weitere Sites sind abgedeckt}}"
"#,
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(
            !result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "icu.argument_occurrence_mismatch")
        );
    }

    #[test]
    fn accepts_runtime_literal_apostrophes_in_catalog_audit() {
        let fixture = create_fixture_dir("catalog-audit-apostrophes");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Set your working hours and let clients book only when you're available."
msgstr ""

msgid "We've got {count, plural, one {one opening} other {# openings}}."
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Set your working hours and let clients book only when you're available."
msgstr "Lege deine Arbeitszeiten fest, damit Kund:innen nur buchen, wenn du verfügbar bist."

msgid "We've got {count, plural, one {one opening} other {# openings}}."
msgstr "Wir haben {count, plural, one {einen freien Termin} other {# freie Termine}}."
"#,
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(
            !result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "icu.invalid_syntax")
        );
    }

    #[test]
    fn flags_translations_whose_quote_swallows_a_placeholder() {
        let fixture = create_fixture_dir("catalog-audit-quoted-placeholder");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "{title} is ready"
msgstr ""
"#,
        )
        .expect("write en");
        // `L'{title}` is a quoted literal for the runtime parser, so the
        // translation renders `L{title} est prêt` and no longer uses `title`.
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "{title} is ready"
msgstr "L'{title} est bereit"
"#,
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(
            result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "icu.missing_argument"
                    && diagnostic.locale.as_deref() == Some("de"))
        );
    }

    #[test]
    fn reports_fuzzy_entries_through_the_review_aware_catalog() {
        let fixture = create_fixture_dir("catalog-audit-fuzzy");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            "msgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            "#, fuzzy\nmsgid \"Hello\"\nmsgstr \"Hallo\"\n",
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(
            result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "catalog.fuzzy_flag"
                    && diagnostic.locale.as_deref() == Some("de"))
        );
    }

    #[test]
    fn keeps_real_invalid_icu_syntax_in_catalog_audit() {
        let fixture = create_fixture_dir("catalog-audit-invalid-icu");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Hello {name}"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Hello {name}"
msgstr "Hallo {{name}}"
"#,
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(
            result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.code == "icu.invalid_syntax"
                    && diagnostic.locale.as_deref() == Some("de"))
        );
    }

    #[test]
    fn target_text_checks_are_opt_in_read_only_and_share_preflight_warnings() {
        for format in [
            crate::PalamedesCatalogFormat::Po,
            crate::PalamedesCatalogFormat::Fcl,
        ] {
            let fixture = create_fixture_dir("catalog-target-text");
            let locale_dir = fixture.join("src/locales");
            fs::create_dir_all(&locale_dir).expect("locale dir");
            let extension = if format == crate::PalamedesCatalogFormat::Po {
                "po"
            } else {
                "fcl"
            };
            for (locale, translation) in [("en", ""), ("de", " Épargner #@ lock: abc")] {
                let po = format!(
                    "msgid \"\"\nmsgstr \"\"\n\"Language: {locale}\\n\"\n\n#, fuzzy\nmsgctxt \"button\"\nmsgid \"Save\"\nmsgstr {translation:?}\n"
                );
                let content = if format == crate::PalamedesCatalogFormat::Po {
                    po
                } else {
                    ferrocat::convert_catalog(
                        ferrocat::ConvertCatalogOptions::new(
                            &po,
                            "en",
                            ferrocat::CatalogMode::IcuPo,
                            ferrocat::CatalogMode::IcuFcl,
                        )
                        .with_locale(locale),
                    )
                    .expect("convert FCL")
                    .content
                };
                fs::write(locale_dir.join(format!("{locale}.{extension}")), content)
                    .expect("write catalog");
            }
            let target_path = locale_dir.join(format!("de.{extension}"));
            let before = fs::read(&target_path).expect("before");
            let request = |checks| {
                let mut configuration = config(&fixture);
                configuration.catalogs[0].format = format;
                CatalogAuditRequest {
                    config: configuration,
                    locales: vec!["de".to_owned()],
                    checks,
                    metadata: Vec::new(),
                }
            };
            let disabled = audit_catalogs(request(CatalogAuditCheckOptions::default()))
                .expect("default audit");
            assert!(
                disabled
                    .diagnostics
                    .iter()
                    .all(|diagnostic| !diagnostic.code.starts_with("target."))
            );
            let enabled = audit_catalogs(request(CatalogAuditCheckOptions {
                target_text: crate::TargetTextCheckOptions {
                    boundary_whitespace: true,
                    metadata_leakage: true,
                },
                ..Default::default()
            }))
            .expect("opt-in audit");
            let warnings = enabled
                .diagnostics
                .iter()
                .filter(|diagnostic| diagnostic.code.starts_with("target."))
                .collect::<Vec<_>>();
            assert_eq!(warnings.len(), 2);
            assert_eq!(enabled.summary.warnings, disabled.summary.warnings + 2);
            for warning in warnings {
                assert_eq!(warning.severity, crate::CatalogDiagnosticSeverity::Warning);
                assert_eq!(warning.locale.as_deref(), Some("de"));
                let key = warning.source_key.as_ref().expect("identity");
                assert_eq!(key.message, "Save");
                assert_eq!(key.context.as_deref(), Some("button"));
                assert!(warning.span.is_some());
            }
            assert_eq!(fs::read(target_path).expect("after"), before);
        }
    }

    #[test]
    fn audit_rejects_direct_api_unsafe_catalog_paths_and_locales() {
        let fixture = create_fixture_dir("catalog-audit-unsafe-path");
        let backslash_escape = audit_catalogs(CatalogAuditRequest {
            config: CatalogArtifactConfig {
                root_dir: fixture.to_string_lossy().into_owned(),
                locales: vec!["en".to_owned(), "de".to_owned()],
                source_locale: "en".to_owned(),
                fallback_locales: None,
                pseudo_locale: None,
                catalogs: vec![CatalogConfig {
                    path: r"..\outside\{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                }],
            },
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect_err("backslash traversal must be rejected");
        assert!(
            backslash_escape.to_string().contains("Unsafe catalog path"),
            "unexpected error: {backslash_escape}"
        );

        let invalid_locale = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["../outside".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect_err("invalid requested locale must be rejected");
        assert!(
            invalid_locale.to_string().contains("Invalid locale"),
            "unexpected error: {invalid_locale}"
        );
    }

    #[test]
    fn audits_mixed_source_locale_catalogs_against_each_catalogs_source_locale() {
        let fixture = create_fixture_dir("catalog-audit-mixed-source");
        let app_dir = fixture.join("locales/app");
        let blog_dir = fixture.join("locales/blog");
        fs::create_dir_all(&app_dir).expect("app dir");
        fs::create_dir_all(&blog_dir).expect("blog dir");

        // App catalog (`source_locale: en`): `de` is missing translation.
        fs::write(
            app_dir.join("en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
        )
        .expect("app en");
        fs::write(
            app_dir.join("de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hello\"\nmsgstr \"\"\n",
        )
        .expect("app de");

        // Blog catalog (`source_locale: de`): `en` is missing translation.
        fs::write(
            blog_dir.join("de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hallo Welt\"\nmsgstr \"Hallo Welt\"\n",
        )
        .expect("blog de");
        fs::write(
            blog_dir.join("en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hallo Welt\"\nmsgstr \"\"\n",
        )
        .expect("blog en");

        let report = audit_catalogs(CatalogAuditRequest {
            config: CatalogArtifactConfig {
                root_dir: fixture.to_string_lossy().into_owned(),
                locales: vec!["en".to_owned(), "de".to_owned()],
                source_locale: "en".to_owned(),
                fallback_locales: None,
                pseudo_locale: None,
                catalogs: vec![
                    CatalogConfig {
                        path: "locales/app/{locale}".to_owned(),
                        format: PalamedesCatalogFormat::Po,
                        source_locale: None,
                    },
                    CatalogConfig {
                        path: "locales/blog/{locale}".to_owned(),
                        format: PalamedesCatalogFormat::Po,
                        source_locale: Some("de".to_owned()),
                    },
                ],
            },
            locales: Vec::new(),
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit mixed source catalogs");

        assert_eq!(report.summary.source_messages, 2);
        let missing_locales = report
            .diagnostics
            .iter()
            .filter(|diag| diag.code == ferrocat::po::diagnostic_codes::catalog::EMPTY_TRANSLATION)
            .filter_map(|diag| diag.locale.as_deref())
            .collect::<Vec<_>>();
        assert_eq!(
            missing_locales,
            vec!["de", "en"],
            "diagnostics: {:?}",
            report.diagnostics
        );

        let _ = fs::remove_dir_all(&fixture);
    }

    #[test]
    fn route_slug_audit_skips_catalogs_without_url_slug_entries() {
        let fixture = create_fixture_dir("catalog-audit-no-slugs");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello / world :param\"\nmsgstr \"\"\n",
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hello / world :param\"\nmsgstr \"Hallo / Welt :param\"\n",
        )
        .expect("write de");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert_eq!(result.summary.errors, 0);
        assert!(result.diagnostics.is_empty(), "{:?}", result.diagnostics);
        let _ = fs::remove_dir_all(&fixture);
    }

    #[test]
    fn route_slug_audit_reports_a_reserved_segment_before_it_is_translated() {
        let fixture = create_fixture_dir("catalog-audit-reserved-route-slug");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"__proto__\"\nmsgstr \"\"\n",
        )
        .expect("write en");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["en".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        assert!(result.diagnostics.iter().any(|diagnostic| {
            diagnostic.code == "route-slug-invalid" && diagnostic.message.contains("__proto__")
        }));
    }

    #[test]
    fn route_slug_audit_validates_url_safety_and_per_locale_collisions() {
        let fixture = create_fixture_dir("catalog-audit-route-slugs");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgctxt "URL Slug"
msgid "products"
msgstr ""

msgctxt "URL Slug"
msgid "goods"
msgstr ""

msgctxt "URL Slug"
msgid "about"
msgstr ""

msgctxt "URL Slug"
msgid "slash-bad"
msgstr ""

msgctxt "URL Slug"
msgid "param-bad"
msgstr ""

msgctxt "URL Slug"
msgid "space-bad"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgctxt "URL Slug"
msgid "products"
msgstr "produkte"

msgctxt "URL Slug"
msgid "goods"
msgstr "Produkte"

msgctxt "URL Slug"
msgid "about"
msgstr "about"

msgctxt "URL Slug"
msgid "slash-bad"
msgstr "nested/path"

msgctxt "URL Slug"
msgid "param-bad"
msgstr ":slug"

msgctxt "URL Slug"
msgid "space-bad"
msgstr "my products"
"#,
        )
        .expect("write de");
        fs::write(
            locale_dir.join("es.po"),
            r#"msgid ""
msgstr ""
"Language: es\n"

msgctxt "URL Slug"
msgid "products"
msgstr "productos"

msgctxt "URL Slug"
msgid "goods"
msgstr "bienes"

msgctxt "URL Slug"
msgid "about"
msgstr "about"

msgctxt "URL Slug"
msgid "slash-bad"
msgstr "valido-1"

msgctxt "URL Slug"
msgid "param-bad"
msgstr "valido-2"

msgctxt "URL Slug"
msgid "space-bad"
msgstr "valido-3"
"#,
        )
        .expect("write es");

        let result = audit_catalogs(CatalogAuditRequest {
            config: config(&fixture),
            locales: vec!["de".to_owned(), "es".to_owned()],
            checks: CatalogAuditCheckOptions::default(),
            metadata: Vec::new(),
        })
        .expect("audit");

        let invalid = result
            .diagnostics
            .iter()
            .filter(|diagnostic| diagnostic.code == "route-slug-invalid")
            .collect::<Vec<_>>();
        assert_eq!(invalid.len(), 3, "invalid diagnostics: {:?}", invalid);
        assert!(invalid.iter().all(|diagnostic| {
            diagnostic.severity == crate::CatalogDiagnosticSeverity::Error
                && diagnostic.locale.as_deref() == Some("de")
        }));

        let collisions = result
            .diagnostics
            .iter()
            .filter(|diagnostic| diagnostic.code == "route-slug-collision")
            .collect::<Vec<_>>();
        assert_eq!(
            collisions.len(),
            1,
            "collision diagnostics: {:?}",
            collisions
        );
        assert_eq!(collisions[0].locale.as_deref(), Some("de"));
        assert!(
            collisions[0]
                .source_key
                .as_ref()
                .is_some_and(|key| key.context.as_deref() == Some("URL Slug"))
        );

        // Identical slug "about" across `de` and `es` is explicitly allowed.
        assert!(
            !result
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.locale.as_deref() == Some("es")),
            "es locale must have no route diagnostics: {:?}",
            result.diagnostics
        );
        assert_eq!(result.summary.errors, 4);

        let _ = fs::remove_dir_all(&fixture);
    }

    fn config(root: &std::path::Path) -> CatalogArtifactConfig {
        CatalogArtifactConfig {
            root_dir: root.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned(), "es".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        }
    }

    #[derive(Debug, PartialEq)]
    struct AuditSignature {
        target_locales: usize,
        diagnostics: usize,
        errors: usize,
        warnings: usize,
        infos: usize,
        source_messages: usize,
        diagnostic_details: Vec<(String, Option<String>, Option<String>)>,
    }

    fn audit_signature(result: &super::CatalogAuditResult) -> AuditSignature {
        AuditSignature {
            target_locales: result.summary.target_locales,
            diagnostics: result.summary.diagnostics,
            errors: result.summary.errors,
            warnings: result.summary.warnings,
            infos: result.summary.infos,
            source_messages: result.summary.source_messages,
            diagnostic_details: result
                .diagnostics
                .iter()
                .map(|diagnostic| {
                    (
                        diagnostic.code.clone(),
                        diagnostic.locale.clone(),
                        diagnostic.name.clone(),
                    )
                })
                .collect(),
        }
    }

    fn create_fixture_dir(name: &str) -> std::path::PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system time")
            .as_nanos();
        let path =
            std::env::temp_dir().join(format!("palamedes-{name}-{}-{stamp}", std::process::id()));
        fs::create_dir_all(&path).expect("fixture dir");
        path
    }
}

//! Parser-free localized route manifest compilation and route slug validation.
//!
//! Only catalog entries carrying `msgctxt "URL Slug"` participate in route
//! manifest compilation. The rendered module contains explicit per-locale
//! segment maps (including the source locale and any per-catalog source
//! locales) with zero UI strings, zero ICU formatters, and zero parsers.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

use ferrocat::{ApiError, CatalogMessage, EffectiveTranslationRef, ParseCatalogOptions};
use serde::{Deserialize, Serialize};

use crate::catalog_artifact::{
    CatalogArtifactConfig, is_valid_locale, parse_catalog_for_compile,
    resolve_contained_catalog_file_path, resolve_locale_chain,
};
use crate::contained_fs::read_optional_contained_catalog_file;
use crate::diagnostic::{CatalogDiagnosticSeverity, CatalogDiagnosticSourceKey};
use crate::error::{PalamedesError, PalamedesResult};

/// Gettext `msgctxt` used for localized URL route segments and MDX page slugs.
pub const URL_SLUG_CONTEXT: &str = crate::source_macros::URL_SLUG_CONTEXT;

/// Diagnostic code emitted when a translated URL slug segment is not URL-safe.
pub const ROUTE_SLUG_INVALID_CODE: &str = "route-slug-invalid";

/// Diagnostic code emitted when two distinct `"URL Slug"` entries map to the
/// same normalized segment within one locale.
pub const ROUTE_SLUG_COLLISION_CODE: &str = "route-slug-collision";

/// Diagnostic code emitted when multiple configured catalogs assign different
/// translations to the same canonical `"URL Slug"` segment in one locale.
pub const ROUTE_SLUG_CONFLICT_CODE: &str = "route-slug-conflict";

/// Request for compiling a parser-free route manifest from configured catalogs.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RouteManifestRequest {
    /// Catalog configuration used to resolve files, locales, and fallback chains.
    pub config: CatalogArtifactConfig,
    /// Optional subset of locales to compile. Defaults to all configured `config.locales`.
    #[serde(default)]
    pub locales: Vec<String>,
    /// Optional default locale recorded in the manifest. Defaults to `config.source_locale`.
    #[serde(default)]
    pub default_locale: Option<String>,
}

/// One diagnostic emitted while compiling or validating a route manifest.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RouteManifestDiagnostic {
    /// Severity for the diagnostic.
    pub severity: CatalogDiagnosticSeverity,
    /// Stable machine-readable diagnostic code.
    pub code: String,
    /// Human-readable explanation of the failure.
    pub message: String,
    /// Catalog path associated with this diagnostic, when known.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub catalog_path: Option<String>,
    /// Locale associated with the diagnostic, when known.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locale: Option<String>,
    /// Source identity associated with the diagnostic, when applicable.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_key: Option<CatalogDiagnosticSourceKey>,
    /// Slug segment associated with the diagnostic, when applicable.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slug: Option<String>,
}

/// Structured parser-free route manifest payload serialized into ESM output.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RouteManifestData {
    /// Compiled locales in deterministic order.
    pub locales: Vec<String>,
    /// Source locale, if it is one of the compiled `locales`.
    ///
    /// `createRouteManifest()` rejects a source locale without its own map in
    /// `segments_by_locale`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_locale: Option<String>,
    /// Explicit `locale -> (canonicalSegment -> localizedSegment)` maps.
    ///
    /// Every locale in `locales`, including `source_locale`, has an explicit
    /// map entry.
    pub segments_by_locale: BTreeMap<String, BTreeMap<String, String>>,
}

/// Result of compiling localized route segments across configured catalogs.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RouteManifestResult {
    /// Compiled locales in deterministic order.
    pub locales: Vec<String>,
    /// Default locale for route resolution.
    pub default_locale: String,
    /// Explicit `locale -> (canonicalSegment -> localizedSegment)` maps.
    pub segments_by_locale: BTreeMap<String, BTreeMap<String, String>>,
    /// Validation diagnostics found while compiling route slugs.
    pub diagnostics: Vec<RouteManifestDiagnostic>,
    /// Catalog files observed while compiling the manifest.
    pub watch_files: Vec<String>,
    /// Compact, parser-free ESM module source when compilation has no errors.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
}

/// A canonical segment becomes a key of an object literal in the generated
/// module, where `__proto__` would set the prototype and vanish without a trace.
pub(crate) fn is_reserved_route_segment(canonical: &str) -> bool {
    canonical == "__proto__"
}

/// Validates a localized URL slug and the canonical segment it belongs to.
pub(crate) fn validate_route_slug(canonical: &str, localized: &str) -> Result<(), &'static str> {
    if is_reserved_route_segment(canonical) {
        return Err("a route segment must not be called '__proto__'");
    }
    validate_route_slug_segment(localized)
}

/// Validates that a single localized URL slug segment is safe for URL paths.
fn validate_route_slug_segment(slug: &str) -> Result<(), &'static str> {
    if slug.is_empty() {
        return Err("route slug segment must not be empty");
    }
    if slug.trim() != slug {
        return Err("route slug segment must not have leading or trailing whitespace");
    }
    if slug.chars().any(char::is_whitespace) {
        return Err("route slug segment must not contain whitespace");
    }
    if slug.chars().any(char::is_control) {
        return Err("route slug segment must not contain control characters");
    }
    if slug.contains('/') || slug.contains('\\') {
        return Err("route slug segment must not contain '/' or '\\'");
    }
    if slug.contains('?') || slug.contains('#') {
        return Err("route slug segment must not contain '?' or '#'");
    }
    if slug.contains('%') {
        return Err(
            "route slug segment must not contain '%'; write encoded characters as plain text",
        );
    }
    if slug.contains(':')
        || slug.contains('*')
        || slug.contains('$')
        || slug.contains('[')
        || slug.contains(']')
    {
        return Err(
            "route slug segment must not contain dynamic parameter syntax (':', '*', '$', '[', ']')",
        );
    }
    if slug == "." || slug == ".." {
        return Err("route slug segment must not be '.' or '..'");
    }
    Ok(())
}

/// Normalizes a route slug segment for per-locale collision detection.
#[must_use]
pub(crate) fn normalize_route_slug_key(slug: &str) -> String {
    slug.trim().to_lowercase()
}

/// Renders a compact, parser-free ESM module for [`RouteManifestData`].
///
/// The emitted module contains only static route segment data with zero UI
/// strings, zero ICU formatters, and zero runtime parsers.
///
/// # Errors
///
/// Returns [`PalamedesError::RenderCatalogModule`] if the payload cannot be
/// serialized to JSON.
pub fn render_route_manifest_module(data: &RouteManifestData) -> PalamedesResult<String> {
    let json =
        serde_json::to_string(data).map_err(|error| PalamedesError::RenderCatalogModule {
            message: format!("Failed to serialize route manifest data: {error}"),
        })?;
    let safe_json = crate::js_string::escape_json_for_js(json);
    Ok(format!(
        "export const routeManifestData = {safe_json};\nexport default routeManifestData;\n"
    ))
}

/// Compiles only `msgctxt "URL Slug"` entries across configured catalogs into
/// an explicit per-locale route manifest and parser-free ESM module.
///
/// # Errors
///
/// Returns an error when locale identifiers or catalog paths are invalid, or
/// when an existing catalog file cannot be read, parsed, or normalized.
pub fn compile_route_manifest(
    request: RouteManifestRequest,
) -> PalamedesResult<RouteManifestResult> {
    let raw_locales = if request.locales.is_empty() {
        request.config.locales.clone()
    } else {
        request.locales
    };
    let mut locales = Vec::with_capacity(raw_locales.len());
    let mut seen_locales = BTreeSet::new();
    for locale in raw_locales {
        if !is_valid_locale(&locale) {
            return Err(PalamedesError::InvalidCatalogLocale { locale });
        }
        if seen_locales.insert(locale.clone()) {
            locales.push(locale);
        }
    }

    let default_locale = request
        .default_locale
        .unwrap_or_else(|| request.config.source_locale.clone());
    if !is_valid_locale(&default_locale) {
        return Err(PalamedesError::InvalidCatalogLocale {
            locale: default_locale,
        });
    }

    let mut segments_by_locale = BTreeMap::<String, BTreeMap<String, String>>::new();
    let mut origins_by_locale = BTreeMap::<String, BTreeMap<String, String>>::new();
    for locale in &locales {
        segments_by_locale.insert(locale.clone(), BTreeMap::new());
        origins_by_locale.insert(locale.clone(), BTreeMap::new());
    }

    let mut diagnostics = Vec::new();
    let mut watch_file_set = BTreeSet::new();
    let root_dir = Path::new(&request.config.root_dir);

    for catalog in &request.config.catalogs {
        let catalog_source_locale = catalog.effective_source_locale(&request.config.source_locale);
        let mut needed_locales = BTreeSet::new();
        needed_locales.insert(catalog_source_locale.to_owned());
        for locale in &locales {
            for chain_locale in resolve_locale_chain(&request.config, catalog_source_locale, locale)
            {
                needed_locales.insert(chain_locale);
            }
        }

        let mut loaded_catalogs = BTreeMap::new();
        let mut paths_by_locale = BTreeMap::new();
        for locale in &needed_locales {
            let path = resolve_contained_catalog_file_path(
                root_dir,
                &catalog.path,
                locale,
                catalog.format,
            )?;
            let path_string = path.to_string_lossy().into_owned();
            watch_file_set.insert(path_string.clone());
            paths_by_locale.insert(locale.clone(), path_string);

            let Some(content) = read_optional_contained_catalog_file(root_dir, &path)? else {
                continue;
            };
            let options = ParseCatalogOptions::new(&content, catalog_source_locale)
                .with_locale(locale.as_str())
                .with_mode(catalog.format.ferrocat_mode());
            let parsed = parse_catalog_for_compile(options).map_err(|source_error| {
                if matches!(source_error, ApiError::Conflict(_)) {
                    PalamedesError::NormalizeCatalog {
                        path: path.clone(),
                        source: source_error,
                    }
                } else {
                    PalamedesError::ParseCatalog {
                        path: path.clone(),
                        source: source_error,
                    }
                }
            })?;
            loaded_catalogs.insert(locale.clone(), parsed);
        }

        let mut canonical_segments = BTreeSet::new();
        if let Some(source_catalog) = loaded_catalogs.get(catalog_source_locale) {
            for message in source_catalog.iter() {
                if message.obsolete.is_none()
                    && message.msgctxt.as_deref() == Some(URL_SLUG_CONTEXT)
                {
                    canonical_segments.insert(message.msgid.clone());
                }
            }
        } else {
            for parsed in loaded_catalogs.values() {
                for message in parsed.iter() {
                    if message.obsolete.is_none()
                        && message.msgctxt.as_deref() == Some(URL_SLUG_CONTEXT)
                    {
                        canonical_segments.insert(message.msgid.clone());
                    }
                }
            }
        }

        if canonical_segments.is_empty() {
            continue;
        }

        let source_path = paths_by_locale
            .get(catalog_source_locale)
            .cloned()
            .unwrap_or_default();

        for locale in &locales {
            let chain = resolve_locale_chain(&request.config, catalog_source_locale, locale);
            for canonical_segment in &canonical_segments {
                let mut resolved: Option<(String, String)> = None;
                for chain_locale in &chain {
                    let Some(parsed) = loaded_catalogs.get(chain_locale) else {
                        continue;
                    };
                    let Some(message) = parsed
                        .get_by_parts(canonical_segment, Some(URL_SLUG_CONTEXT))
                        .filter(|message| message.obsolete.is_none())
                    else {
                        continue;
                    };
                    if let Some(value) =
                        singular_translation(message).filter(|value| !value.is_empty())
                    {
                        let path = paths_by_locale
                            .get(chain_locale)
                            .cloned()
                            .unwrap_or_else(|| source_path.clone());
                        resolved = Some((value.to_owned(), path));
                        break;
                    }
                }

                let (localized_segment, resolved_path) =
                    resolved.unwrap_or_else(|| (canonical_segment.clone(), source_path.clone()));

                if let Err(reason) = validate_route_slug(canonical_segment, &localized_segment) {
                    diagnostics.push(RouteManifestDiagnostic {
                        severity: CatalogDiagnosticSeverity::Error,
                        code: ROUTE_SLUG_INVALID_CODE.to_owned(),
                        message: format!(
                            "Route slug \"{localized_segment}\" in locale \"{locale}\" is invalid: {reason}."
                        ),
                        catalog_path: (!resolved_path.is_empty()).then_some(resolved_path.clone()),
                        locale: Some(locale.clone()),
                        source_key: Some(CatalogDiagnosticSourceKey {
                            message: canonical_segment.clone(),
                            context: Some(URL_SLUG_CONTEXT.to_owned()),
                        }),
                        slug: Some(localized_segment.clone()),
                    });
                }

                let locale_segments = segments_by_locale
                    .get_mut(locale)
                    .expect("every requested locale is initialized");
                let locale_origins = origins_by_locale
                    .get_mut(locale)
                    .expect("every requested locale origin map is initialized");
                if let Some(existing) = locale_segments.get(canonical_segment) {
                    if existing != &localized_segment {
                        let existing_path = locale_origins
                            .get(canonical_segment)
                            .cloned()
                            .unwrap_or_default();
                        diagnostics.push(RouteManifestDiagnostic {
                            severity: CatalogDiagnosticSeverity::Error,
                            code: ROUTE_SLUG_CONFLICT_CODE.to_owned(),
                            message: format!(
                                "Route slug \"{canonical_segment}\" in locale \"{locale}\" translates to \"{localized_segment}\" in {resolved_path}, conflicting with \"{existing}\" from {existing_path}."
                            ),
                            catalog_path: (!resolved_path.is_empty())
                                .then_some(resolved_path.clone()),
                            locale: Some(locale.clone()),
                            source_key: Some(CatalogDiagnosticSourceKey {
                                message: canonical_segment.clone(),
                                context: Some(URL_SLUG_CONTEXT.to_owned()),
                            }),
                            slug: Some(localized_segment.clone()),
                        });
                    }
                } else {
                    locale_segments.insert(canonical_segment.clone(), localized_segment);
                    locale_origins.insert(canonical_segment.clone(), resolved_path);
                }
            }
        }
    }

    // Check per-locale collisions across all compiled URL Slug entries.
    for (locale, segments) in &segments_by_locale {
        let mut seen = BTreeMap::<String, &str>::new();
        for (canonical_segment, localized_segment) in segments {
            let normalized = normalize_route_slug_key(localized_segment);
            if normalized.is_empty() {
                continue;
            }
            if let Some(first_canonical) = seen.get(&normalized) {
                let catalog_path = origins_by_locale
                    .get(locale)
                    .and_then(|origins| origins.get(canonical_segment))
                    .filter(|path| !path.is_empty())
                    .cloned();
                diagnostics.push(RouteManifestDiagnostic {
                    severity: CatalogDiagnosticSeverity::Error,
                    code: ROUTE_SLUG_COLLISION_CODE.to_owned(),
                    message: format!(
                        "Route slug \"{localized_segment}\" in locale \"{locale}\" collides with another URL Slug entry (\"{first_canonical}\")."
                    ),
                    catalog_path,
                    locale: Some(locale.clone()),
                    source_key: Some(CatalogDiagnosticSourceKey {
                        message: canonical_segment.clone(),
                        context: Some(URL_SLUG_CONTEXT.to_owned()),
                    }),
                    slug: Some(localized_segment.clone()),
                });
            } else {
                seen.insert(normalized, canonical_segment.as_str());
            }
        }
    }

    let has_errors = diagnostics
        .iter()
        .any(|diagnostic| diagnostic.severity == CatalogDiagnosticSeverity::Error);
    let code = if has_errors {
        None
    } else {
        Some(render_route_manifest_module(&RouteManifestData {
            locales: locales.clone(),
            source_locale: locales
                .contains(&default_locale)
                .then(|| default_locale.clone()),
            segments_by_locale: segments_by_locale.clone(),
        })?)
    };

    Ok(RouteManifestResult {
        locales,
        default_locale,
        segments_by_locale,
        diagnostics,
        watch_files: watch_file_set.into_iter().collect(),
        code,
    })
}

fn singular_translation(message: &CatalogMessage) -> Option<&str> {
    match message.effective_translation() {
        EffectiveTranslationRef::Singular(value) => Some(value),
        EffectiveTranslationRef::Plural(_) => None,
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    use oxc_allocator::Allocator;
    use oxc_parser::Parser;
    use oxc_span::SourceType;

    use super::{
        ROUTE_SLUG_COLLISION_CODE, ROUTE_SLUG_INVALID_CODE, RouteManifestRequest, URL_SLUG_CONTEXT,
        compile_route_manifest,
    };
    use crate::{CatalogArtifactConfig, CatalogConfig, PalamedesCatalogFormat};

    #[test]
    fn compiles_explicit_per_locale_route_manifest_without_ui_strings() {
        let fixture = create_fixture_dir("route-manifest-basic");
        let locale_dir = fixture.join("src/locales");
        fs::create_dir_all(&locale_dir).expect("locale dir");
        fs::write(
            locale_dir.join("en.po"),
            r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Welcome to our store"
msgstr ""

msgctxt "URL Slug"
msgid "products"
msgstr ""

msgctxt "URL Slug"
msgid "about"
msgstr ""
"#,
        )
        .expect("write en");
        fs::write(
            locale_dir.join("de.po"),
            r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Welcome to our store"
msgstr "Willkommen in unserem Shop"

msgctxt "URL Slug"
msgid "products"
msgstr "produkte"

msgctxt "URL Slug"
msgid "about"
msgstr "ueber-uns"
"#,
        )
        .expect("write de");

        let result = compile_route_manifest(RouteManifestRequest {
            config: CatalogArtifactConfig {
                root_dir: fixture.to_string_lossy().into_owned(),
                locales: vec!["en".to_owned(), "de".to_owned()],
                source_locale: "en".to_owned(),
                fallback_locales: None,
                pseudo_locale: None,
                catalogs: vec![CatalogConfig {
                    path: "src/locales/{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                }],
            },
            locales: Vec::new(),
            default_locale: None,
        })
        .expect("compile route manifest");

        assert!(result.diagnostics.is_empty(), "{:?}", result.diagnostics);
        assert_eq!(result.locales, vec!["en", "de"]);
        assert_eq!(result.default_locale, "en");
        assert_eq!(
            result
                .segments_by_locale
                .get("en")
                .and_then(|m| m.get("products"))
                .map(String::as_str),
            Some("products")
        );
        assert_eq!(
            result
                .segments_by_locale
                .get("en")
                .and_then(|m| m.get("about"))
                .map(String::as_str),
            Some("about")
        );
        assert_eq!(
            result
                .segments_by_locale
                .get("de")
                .and_then(|m| m.get("products"))
                .map(String::as_str),
            Some("produkte")
        );
        assert_eq!(
            result
                .segments_by_locale
                .get("de")
                .and_then(|m| m.get("about"))
                .map(String::as_str),
            Some("ueber-uns")
        );

        let code = result.code.expect("rendered module");
        assert!(code.contains("export const routeManifestData = "), "{code}");
        assert!(!code.contains("Welcome to our store"), "{code}");
        assert!(!code.contains("Willkommen in unserem Shop"), "{code}");

        let allocator = Allocator::default();
        let parsed = Parser::new(&allocator, &code, SourceType::mjs()).parse();
        assert!(
            parsed.diagnostics.is_empty(),
            "rendered route manifest must be valid ESM: {:?}",
            parsed.diagnostics
        );
    }

    #[test]
    fn supports_mixed_per_catalog_source_locales() {
        let fixture = create_fixture_dir("route-manifest-mixed-source");
        let en_dir = fixture.join("locales/marketing");
        let de_dir = fixture.join("locales/legal");
        fs::create_dir_all(&en_dir).expect("en dir");
        fs::create_dir_all(&de_dir).expect("de dir");

        fs::write(
            en_dir.join("en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"products\"\nmsgstr \"\"\n",
        )
        .expect("write marketing en");
        fs::write(
            en_dir.join("de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"products\"\nmsgstr \"produkte\"\n",
        )
        .expect("write marketing de");

        fs::write(
            de_dir.join("de.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"impressum\"\nmsgstr \"\"\n",
        )
        .expect("write legal de");
        fs::write(
            de_dir.join("en.po"),
            "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgctxt \"URL Slug\"\nmsgid \"impressum\"\nmsgstr \"imprint\"\n",
        )
        .expect("write legal en");

        let result = compile_route_manifest(RouteManifestRequest {
            config: CatalogArtifactConfig {
                root_dir: fixture.to_string_lossy().into_owned(),
                locales: vec!["en".to_owned(), "de".to_owned()],
                source_locale: "en".to_owned(),
                fallback_locales: None,
                pseudo_locale: None,
                catalogs: vec![
                    CatalogConfig {
                        path: "locales/marketing/{locale}".to_owned(),
                        format: PalamedesCatalogFormat::Po,
                        source_locale: None,
                    },
                    CatalogConfig {
                        path: "locales/legal/{locale}".to_owned(),
                        format: PalamedesCatalogFormat::Po,
                        source_locale: Some("de".to_owned()),
                    },
                ],
            },
            locales: Vec::new(),
            default_locale: None,
        })
        .expect("compile mixed source manifest");

        assert!(result.diagnostics.is_empty(), "{:?}", result.diagnostics);
        assert_eq!(result.segments_by_locale["en"]["products"], "products");
        assert_eq!(result.segments_by_locale["en"]["impressum"], "imprint");
        assert_eq!(result.segments_by_locale["de"]["products"], "produkte");
        assert_eq!(result.segments_by_locale["de"]["impressum"], "impressum");
    }

    #[test]
    fn rejects_percent_encoded_slugs() {
        assert!(super::validate_route_slug("about", "über").is_ok());
        assert!(super::validate_route_slug("about", "%C3%BCber").is_err());
    }

    #[test]
    fn rejects_invalid_slugs_and_per_locale_collisions() {
        let fixture = create_fixture_dir("route-manifest-errors");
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
msgid "broken"
msgstr ""

msgctxt "URL Slug"
msgid "__proto__"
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
msgid "broken"
msgstr "bad/slug"

msgctxt "URL Slug"
msgid "__proto__"
msgstr "beispiel"
"#,
        )
        .expect("write de");

        let result = compile_route_manifest(RouteManifestRequest {
            config: CatalogArtifactConfig {
                root_dir: fixture.to_string_lossy().into_owned(),
                locales: vec!["en".to_owned(), "de".to_owned()],
                source_locale: "en".to_owned(),
                fallback_locales: None,
                pseudo_locale: None,
                catalogs: vec![CatalogConfig {
                    path: "src/locales/{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                }],
            },
            locales: Vec::new(),
            default_locale: None,
        })
        .expect("compile returns diagnostics");

        assert!(result.code.is_none());
        assert!(result.diagnostics.iter().any(|diagnostic| {
            diagnostic.code == ROUTE_SLUG_INVALID_CODE
                && diagnostic.locale.as_deref() == Some("de")
                && diagnostic
                    .source_key
                    .as_ref()
                    .and_then(|key| key.context.as_deref())
                    == Some(URL_SLUG_CONTEXT)
        }));
        // As a key of the generated object literal it would silently set the prototype.
        assert!(result.diagnostics.iter().any(|diagnostic| {
            diagnostic.code == ROUTE_SLUG_INVALID_CODE
                && diagnostic.slug.as_deref() == Some("beispiel")
                && diagnostic.message.contains("__proto__")
        }));
        assert!(result.diagnostics.iter().any(|diagnostic| {
            diagnostic.code == ROUTE_SLUG_COLLISION_CODE
                && diagnostic.locale.as_deref() == Some("de")
        }));
    }

    fn create_fixture_dir(name: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock")
            .as_nanos();
        std::env::temp_dir().join(format!("palamedes-{name}-{}-{nanos}", std::process::id()))
    }
}

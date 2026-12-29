use std::collections::BTreeMap;

use napi::bindgen_prelude::Result;
use napi_derive::napi;

use crate::catalog::{CatalogDiagnosticSeverity, CatalogDiagnosticSourceKey};
use crate::catalog_config::CatalogArtifactConfig;
use crate::shared::to_napi_error;

#[napi(object)]
pub struct RouteManifestRequest {
    pub config: CatalogArtifactConfig,
    pub locales: Option<Vec<String>>,
    pub default_locale: Option<String>,
}

#[napi(object)]
pub struct RouteManifestDiagnostic {
    pub severity: CatalogDiagnosticSeverity,
    pub code: String,
    pub message: String,
    pub catalog_path: Option<String>,
    pub locale: Option<String>,
    pub source_key: Option<CatalogDiagnosticSourceKey>,
    pub slug: Option<String>,
}

#[napi(object)]
pub struct RouteManifestResult {
    pub locales: Vec<String>,
    pub default_locale: String,
    pub segments_by_locale: BTreeMap<String, BTreeMap<String, String>>,
    pub diagnostics: Vec<RouteManifestDiagnostic>,
    pub watch_files: Vec<String>,
    pub code: Option<String>,
}

impl From<palamedes::RouteManifestDiagnostic> for RouteManifestDiagnostic {
    fn from(value: palamedes::RouteManifestDiagnostic) -> Self {
        Self {
            severity: value.severity.into(),
            code: value.code,
            message: value.message,
            catalog_path: value.catalog_path,
            locale: value.locale,
            source_key: value.source_key.map(Into::into),
            slug: value.slug,
        }
    }
}

impl From<palamedes::RouteManifestResult> for RouteManifestResult {
    fn from(value: palamedes::RouteManifestResult) -> Self {
        Self {
            locales: value.locales,
            default_locale: value.default_locale,
            segments_by_locale: value.segments_by_locale,
            diagnostics: value.diagnostics.into_iter().map(Into::into).collect(),
            watch_files: value.watch_files,
            code: value.code,
        }
    }
}

#[napi(catch_unwind)]
/// Compiles only `msgctxt "URL Slug"` entries across configured catalogs into
/// an explicit per-locale route manifest and parser-free ESM module.
///
/// # Errors
///
/// Returns an error when locale identifiers, catalog paths, or catalog files
/// cannot be read or parsed.
pub fn compile_route_manifest(request: RouteManifestRequest) -> Result<RouteManifestResult> {
    let request = palamedes::RouteManifestRequest {
        config: request.config.into(),
        locales: request.locales.unwrap_or_default(),
        default_locale: request.default_locale,
    };
    let result = palamedes::compile_route_manifest(request).map_err(to_napi_error)?;
    Ok(RouteManifestResult::from(result))
}

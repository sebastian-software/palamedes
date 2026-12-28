use super::{
    CatalogArtifactConfig, CatalogArtifactDiagnosticSeverity, CatalogArtifactRequest,
    CatalogArtifactSelectedRequest, CatalogCompilationCache, CatalogConfig, FallbackLocales,
    PalamedesCatalogFormat, compile_catalog_artifact, compile_catalog_artifact_selected,
    compile_catalog_artifact_selected_cached,
    compile_catalog_artifact_selected_cached_without_waiting, is_valid_locale,
    resolve_catalog_file_path, try_resolve_catalog_file_path, validate_catalog_path_pattern,
};
use crate::test_support::scope_macro_test_source;
use ferrocat::compiled_key;
use std::collections::BTreeSet;
use std::fs;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, mpsc};
use std::thread;
use std::time::Duration;
use std::time::{SystemTime, UNIX_EPOCH};

#[test]
fn catalog_file_paths_preserve_logical_dots_and_canonicalize_storage_extensions() {
    let root = Path::new("workspace");
    let cases = [
        (
            "locales/{locale}/messages.v2",
            "de",
            PalamedesCatalogFormat::Po,
            "locales/de/messages.v2.po",
        ),
        (
            "locales/{locale}",
            "pt.BR",
            PalamedesCatalogFormat::Po,
            "locales/pt.BR.po",
        ),
        (
            "locales/{locale}/messages.po",
            "de",
            PalamedesCatalogFormat::Po,
            "locales/de/messages.po",
        ),
        (
            "locales/{locale}/messages.PO",
            "de",
            PalamedesCatalogFormat::Po,
            "locales/de/messages.po",
        ),
        (
            "locales/{locale}/messages.Po",
            "de",
            PalamedesCatalogFormat::Po,
            "locales/de/messages.po",
        ),
        (
            "locales/{locale}/messages.",
            "de",
            PalamedesCatalogFormat::Po,
            "locales/de/messages.po",
        ),
        (
            "locales/{locale}/messages.fcl",
            "de",
            PalamedesCatalogFormat::Fcl,
            "locales/de/messages.fcl",
        ),
        (
            "locales/{locale}/messages.po",
            "de",
            PalamedesCatalogFormat::Fcl,
            "locales/de/messages.po.fcl",
        ),
        (
            r"locales\{locale}\messages.v2",
            "de",
            PalamedesCatalogFormat::Po,
            "locales/de/messages.v2.po",
        ),
    ];

    for (pattern, locale, format, expected) in cases {
        assert_eq!(
            resolve_catalog_file_path(root, pattern, locale, format),
            root.join(expected),
            "pattern {pattern} for locale {locale}",
        );
    }
}

#[test]
fn locale_and_catalog_path_validators_reject_traversal_and_accept_valid_inputs() {
    for valid in [
        "en",
        "de-DE",
        "zh-Hans",
        "pt.BR",
        "en_US",
        "en-US-x-twain",
        "pseudo",
    ] {
        assert!(is_valid_locale(valid), "expected valid locale: {valid}");
    }
    for invalid in [
        "",
        ".",
        "..",
        "../en",
        "..\\en",
        "../../../tmp/out",
        "en/de",
        "en\\de",
        ".en",
        "en.",
        "en..de",
        "-en",
        "en-",
        "en\0",
        "en de",
        "C:en",
    ] {
        assert!(
            !is_valid_locale(invalid),
            "expected invalid locale: {invalid:?}"
        );
    }

    for valid in [
        "locales/{locale}",
        "src/locales/{locale}/messages.v2",
        "./locales/{locale}",
        r"locales\{locale}\messages.v2",
    ] {
        assert!(
            validate_catalog_path_pattern(valid).is_ok(),
            "expected valid catalog path: {valid}"
        );
    }
    for invalid in [
        "",
        "   ",
        ".",
        "./",
        "/etc/locales/{locale}",
        r"\windows\locales\{locale}",
        "C:/locales/{locale}",
        r"C:\locales\{locale}",
        "../outside/{locale}",
        "locales/../../outside/{locale}",
        r"locales\..\..\outside\{locale}",
        "locales/\0/{locale}",
        ".pmds-lock/{locale}",
        "locales/.PMDS-LOCK/{locale}",
        "locales/.pmds-lock./{locale}",
        "locales/.pmds\u{200b}-lock/{locale}",
        "locales/{locale}/.pmds-lock",
    ] {
        assert!(
            validate_catalog_path_pattern(invalid).is_err(),
            "expected invalid catalog path: {invalid:?}"
        );
    }

    assert!(
        try_resolve_catalog_file_path(
            Path::new("workspace"),
            "locales/.pmds-{locale}/messages",
            "lock",
            PalamedesCatalogFormat::Po
        )
        .is_err(),
        "expanded reserved lock directory segment must be rejected"
    );

    let root = Path::new("workspace");
    assert_eq!(
        try_resolve_catalog_file_path(
            root,
            "locales/{locale}",
            "pt.BR",
            PalamedesCatalogFormat::Po
        )
        .expect("safe catalog path"),
        root.join("locales/pt.BR.po")
    );
    assert!(
        try_resolve_catalog_file_path(
            root,
            "locales/{locale}",
            "../../../tmp/out",
            PalamedesCatalogFormat::Po
        )
        .is_err()
    );
    assert!(
        try_resolve_catalog_file_path(
            root,
            "../outside/{locale}",
            "en",
            PalamedesCatalogFormat::Po
        )
        .is_err()
    );
    assert!(
        try_resolve_catalog_file_path(
            root,
            "/tmp/outside/{locale}",
            "en",
            PalamedesCatalogFormat::Po
        )
        .is_err()
    );
}

#[test]
fn compile_catalog_artifact_rejects_escaping_catalog_paths() {
    let fixture = create_fixture_dir("catalog-artifact-unsafe-path");
    let request = CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "../outside/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: fixture
            .join("../outside/en.po")
            .to_string_lossy()
            .into_owned(),
    };

    let error = compile_catalog_artifact(&request).expect_err("escaping catalog path rejected");
    assert!(
        error.to_string().contains("Unsafe catalog path"),
        "unexpected error: {error}"
    );
}

#[cfg(unix)]
#[test]
fn compile_catalog_artifact_rejects_symlinked_source_and_fallback_catalogs() {
    use std::os::unix::fs::symlink;

    let outside = create_fixture_dir("catalog-artifact-fallback-outside");
    fs::write(
        outside.join("fr.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: fr\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Bonjour\"\n",
    )
    .expect("write outside fallback");

    let fixture = create_fixture_dir("catalog-artifact-fallback-escape");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "")]);
    symlink(outside.join("fr.po"), locale_dir.join("fr.po")).expect("symlink fallback outside");

    let request = CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned(), "fr".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: Some(FallbackLocales::Shared(vec!["fr".to_owned()])),
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };

    let error = compile_catalog_artifact(&request).expect_err("escaping fallback must be rejected");
    assert!(
        error.to_string().contains("Unsafe catalog path"),
        "unexpected error: {error}"
    );
}

#[test]
fn compile_catalog_artifact_requires_repeated_locale_placeholders_to_match() {
    let fixture = create_fixture_dir("catalog-artifact-repeated-locale");
    let en_dir = fixture.join("locales/en");
    fs::create_dir_all(&en_dir).expect("en dir");
    fs::write(
        en_dir.join("en.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
    )
    .expect("write matching en catalog");
    fs::write(
        en_dir.join("de.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Wrong\"\n",
    )
    .expect("write mismatched catalog");

    let config = || CatalogArtifactConfig {
        root_dir: fixture.to_string_lossy().into_owned(),
        locales: vec!["en".to_owned(), "de".to_owned()],
        source_locale: "en".to_owned(),
        fallback_locales: None,
        pseudo_locale: None,
        catalogs: vec![CatalogConfig {
            path: "locales/{locale}/{locale}".to_owned(),
            format: PalamedesCatalogFormat::Po,
            source_locale: None,
        }],
    };

    let matched = compile_catalog_artifact(&CatalogArtifactRequest {
        config: config(),
        resource_path: en_dir.join("en.po").to_string_lossy().into_owned(),
    })
    .expect("matching repeated placeholders succeed");
    assert_eq!(
        matched
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hello")
    );

    let mismatched = compile_catalog_artifact(&CatalogArtifactRequest {
        config: config(),
        resource_path: en_dir.join("de.po").to_string_lossy().into_owned(),
    })
    .expect_err("mismatched repeated placeholders must be rejected");
    assert!(
        mismatched
            .to_string()
            .contains("not matched to any configured catalog path"),
        "unexpected error: {mismatched}"
    );
}

#[test]
fn ensure_catalog_path_contained_rejects_traversal_behind_missing_directories() {
    use super::ensure_catalog_path_contained;

    let fixture = create_fixture_dir("catalog-containment-missing-parent");
    assert!(
        ensure_catalog_path_contained(&fixture, &fixture.join("missing/../../outside/en.po"))
            .is_err()
    );
    let missing_root = fixture.join("does-not-exist");
    assert!(
        ensure_catalog_path_contained(&missing_root, &missing_root.join("a/../../outside/en.po"))
            .is_err()
    );
}

#[test]
fn compile_catalog_artifact_reuses_selected_catalog_for_fallbacks_and_portable_separators() {
    let fixture = create_fixture_dir("catalog-artifact-selected-catalog-and-separators");
    let en_dir = fixture.join("locales/en");
    fs::create_dir_all(&en_dir).expect("en dir");
    fs::write(
        en_dir.join("en.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello from second\"\n",
    )
    .expect("write en fallback");
    fs::write(
        en_dir.join("de.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Hello\"\nmsgstr \"\"\n",
    )
    .expect("write de target");

    let result = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![
                CatalogConfig {
                    path: "locales/{locale}/{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                },
                CatalogConfig {
                    path: r"locales\en\{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                },
            ],
        },
        resource_path: en_dir.join("de.po").to_string_lossy().into_owned(),
    })
    .expect("second catalog with portable separators should compile");

    assert_eq!(
        result
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hello from second")
    );
    assert_eq!(result.missing.len(), 1);
    assert_eq!(result.missing[0].requested_locale, "de");
    assert_eq!(result.missing[0].resolved_locale.as_deref(), Some("en"));

    // Leading `./` / `.\` and repeated separators in portable patterns must
    // normalize so the JS-produced resource path matches native compilation.
    let dot_prefixed = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: r".\locales\en\{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: fixture
            .join("locales/en/de.po")
            .to_string_lossy()
            .into_owned(),
    })
    .expect("dot-prefixed portable catalog pattern should match normalized JS resource path");
    assert_eq!(
        dot_prefixed
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hello from second")
    );
}

#[test]
fn compiles_a_dotted_catalog_name_for_a_dotted_locale() {
    let fixture = create_fixture_dir("catalog-artifact-dotted-path");
    let source_dir = fixture.join("src/locales/en");
    let target_dir = fixture.join("src/locales/pt.BR");
    fs::create_dir_all(&source_dir).expect("source locale dir");
    fs::create_dir_all(&target_dir).expect("target locale dir");
    fs::write(
        source_dir.join("messages.v2.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"\"\n",
    )
    .expect("write source catalog");
    fs::write(
        target_dir.join("messages.v2.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: pt.BR\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Olá\"\n",
    )
    .expect("write target catalog");

    let target_path = target_dir.join("messages.v2.po");
    let request = CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "pt.BR".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}/messages.v2".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: target_path.to_string_lossy().into_owned(),
    };

    let result = compile_catalog_artifact(&request).expect("compile dotted catalog path");

    assert_eq!(
        result
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Olá"),
    );
    assert_eq!(
        result.watch_files,
        vec![target_path, source_dir.join("messages.v2.po")]
    );
}

#[test]
fn compiles_catalog_artifact_with_ferrocat_v1_keys() {
    let fixture = create_fixture_dir("catalog-artifact");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Hello"
msgstr ""

msgid "Only source"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("de.po"),
        r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Hello"
msgstr "Hallo"
"#,
    )
    .expect("write de");

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(!result.watch_files.is_empty());
    assert_eq!(
        result
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hallo")
    );
    assert!(result.messages.values().any(|value| value == "Only source"));
    assert_eq!(result.missing.len(), 1);
    assert_eq!(
        result.missing[0].compiled_id,
        compiled_key("Only source", None)
    );
    assert_eq!(result.missing[0].source_key.message, "Only source");
    assert_eq!(result.missing[0].requested_locale, "de");
    assert_eq!(result.missing[0].resolved_locale.as_deref(), Some("en"));
}

#[test]
fn compile_catalog_artifact_resolves_fuzzy_entries_through_the_fallback_chain() {
    let fixture = create_fixture_dir("catalog-artifact-fuzzy");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(
        &locale_dir,
        "en",
        &[("Fuzzy one", ""), ("Fuzzy only", ""), ("Reviewed", "")],
    );
    write_test_catalog(&locale_dir, "fr", &[("Fuzzy one", "Flou")]);
    let fuzzy_german = "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\n\
         #, fuzzy\nmsgid \"Fuzzy one\"\nmsgstr \"Unscharf\"\n\n\
         #, fuzzy\nmsgid \"Fuzzy only\"\nmsgstr \"Nur unscharf\"\n\n\
         msgid \"Reviewed\"\nmsgstr \"Geprüft\"\n";
    fs::write(locale_dir.join("de.po"), fuzzy_german).expect("write de");

    let config = || CatalogArtifactConfig {
        root_dir: fixture.to_string_lossy().into_owned(),
        locales: vec!["en".to_owned(), "de".to_owned(), "fr".to_owned()],
        source_locale: "en".to_owned(),
        fallback_locales: Some(FallbackLocales::Shared(vec!["fr".to_owned()])),
        pseudo_locale: None,
        catalogs: vec![CatalogConfig {
            path: "src/locales/{locale}".to_owned(),
            format: PalamedesCatalogFormat::Po,
            source_locale: None,
        }],
    };
    let resource_path = locale_dir.join("de.po").to_string_lossy().into_owned();
    let result = compile_catalog_artifact(&CatalogArtifactRequest {
        config: config(),
        resource_path: resource_path.clone(),
    })
    .expect("catalog artifact");

    let message = |source: &str| {
        result
            .messages
            .get(&compiled_key(source, None))
            .map(String::as_str)
    };
    assert_eq!(message("Fuzzy one"), Some("Flou"));
    assert_eq!(message("Fuzzy only"), Some("Fuzzy only"));
    assert_eq!(message("Reviewed"), Some("Geprüft"));
    let missing = result
        .missing
        .iter()
        .map(|entry| {
            (
                entry.source_key.message.as_str(),
                entry.resolved_locale.as_deref(),
            )
        })
        .collect::<Vec<_>>();
    assert_eq!(
        missing,
        [("Fuzzy one", Some("fr")), ("Fuzzy only", Some("en"))]
    );

    // Bundler sidecars compile through the cache; the review flag is part of
    // the content digest, so confirming the entry must invalidate it.
    let cache = CatalogCompilationCache::new(2);
    let selected = CatalogArtifactSelectedRequest {
        config: config(),
        resource_path,
        compiled_ids: vec![compiled_key("Fuzzy only", None)],
    };
    let fuzzy = compile_catalog_artifact_selected_cached(&cache, &selected)
        .expect("selected fuzzy artifact");
    assert_eq!(fuzzy.messages.values().collect::<Vec<_>>(), ["Fuzzy only"]);
    assert_eq!(fuzzy.missing.len(), 1);

    fs::write(
        locale_dir.join("de.po"),
        fuzzy_german.replace("#, fuzzy\n", ""),
    )
    .expect("confirm de");
    let confirmed = compile_catalog_artifact_selected_cached(&cache, &selected)
        .expect("selected confirmed artifact");
    assert_eq!(
        confirmed.messages.values().collect::<Vec<_>>(),
        ["Nur unscharf"]
    );
    assert!(confirmed.missing.is_empty());
}

#[test]
fn compile_catalog_artifact_treats_fcl_fuzzy_entries_as_missing() {
    let fixture = create_fixture_dir("catalog-artifact-fcl-fuzzy");
    let locale_dir = fixture.join("locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    fs::write(
        locale_dir.join("en.fcl"),
        "%FCL1\tsource=en\nHello\t\tHello\n",
    )
    .expect("write en");
    fs::write(
        locale_dir.join("de.fcl"),
        "%FCL1\tsource=en\nHello\t\tHallo\tf=fuzzy\n",
    )
    .expect("write de");

    let result = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Fcl,
                source_locale: None,
            }],
        },
        resource_path: locale_dir.join("de.fcl").to_string_lossy().into_owned(),
    })
    .expect("catalog artifact");

    assert_eq!(
        result
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hello")
    );
    assert_eq!(result.missing.len(), 1);
    assert_eq!(result.missing[0].resolved_locale.as_deref(), Some("en"));
}

#[test]
fn compile_catalog_artifact_collects_diagnostics() {
    let fixture = create_fixture_dir("catalog-artifact-diagnostics");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Hello"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("de.po"),
        r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Hello"
msgstr "{name"
"#,
    )
    .expect("write de");

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert_eq!(result.diagnostics.len(), 1);
    assert_eq!(
        result.diagnostics[0].severity,
        CatalogArtifactDiagnosticSeverity::Error
    );
    assert_eq!(
        result.diagnostics[0].compiled_id,
        compiled_key("Hello", None)
    );
    assert_eq!(result.diagnostics[0].source_key.message, "Hello");
    assert_eq!(result.diagnostics[0].locale, "de");
}

#[test]
fn compile_catalog_artifact_reports_invalid_source_used_as_fallback() {
    let fixture = create_fixture_dir("catalog-artifact-invalid-source-fallback");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    write_test_catalog(&locale_dir, "en", &[("Broken {name", "")]);
    write_test_catalog(&locale_dir, "de", &[]);

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };

    let result = compile_catalog_artifact(&request).expect("artifact diagnostics");
    assert!(result.diagnostics.iter().any(|diagnostic| {
        diagnostic.locale == "en"
            && diagnostic.source_key.message == "Broken {name"
            && diagnostic.severity == CatalogArtifactDiagnosticSeverity::Error
    }));
    assert_eq!(result.missing.len(), 1);
    assert_eq!(result.missing[0].resolved_locale.as_deref(), Some("en"));
}

#[test]
fn compile_catalog_artifact_accepts_runtime_literal_apostrophes() {
    let fixture = create_fixture_dir("catalog-artifact-apostrophes");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Couldn't load applied rules"
msgstr ""

msgid "ACH Benefit Threshold"
msgstr ""

msgid "Approved - but the email didn't send"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("fr.po"),
        r#"msgid ""
msgstr ""
"Language: fr\n"

msgid "Couldn't load applied rules"
msgstr ""

msgid "ACH Benefit Threshold"
msgstr ""

msgid "Approved - but the email didn't send"
msgstr ""
"#,
    )
    .expect("write fr");

    let request = CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "fr".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: locale_dir.join("fr.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(result.diagnostics.is_empty());
}

#[test]
fn compile_catalog_artifact_accepts_self_closing_component_placeholders() {
    let fixture = create_fixture_dir("catalog-artifact-self-closing");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    let message = "Line one<0/>Line two";
    write_test_catalog(&locale_dir, "en", &[(message, "")]);
    write_test_catalog(&locale_dir, "de", &[(message, message)]);

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(
        result.diagnostics.is_empty(),
        "self-closing component placeholder should compile without diagnostics: {:?}",
        result.diagnostics
    );
    assert_eq!(
        result
            .messages
            .get(&compiled_key(message, None))
            .map(String::as_str),
        Some(message)
    );
}

#[test]
fn compile_catalog_artifact_pseudolocalizes_with_ferrocat_runtime_syntax_policy() {
    let fixture = create_fixture_dir("catalog-artifact-pseudo-ferrocat");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "You're {name}"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("pseudo.po"),
        r#"msgid ""
msgstr ""
"Language: pseudo\n"
"#,
    )
    .expect("write pseudo");

    let request = CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "pseudo".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: Some("pseudo".to_owned()),
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: locale_dir.join("pseudo.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");
    let message = result
        .messages
        .get(&compiled_key("You''re {name}", None))
        .expect("pseudolocalized message");

    assert!(message.starts_with("[!! "));
    assert!(message.ends_with(" !!]"));
    assert!(message.contains("{name}"));
    assert_ne!(message, "You''re {name}");
    // The escaped apostrophe stays a single literal apostrophe for the runtime
    // parser instead of being doubled into two.
    assert_eq!(message.matches('\'').count(), 2);
    assert!(result.diagnostics.is_empty());
}

#[test]
fn compile_catalog_artifact_selected_pseudolocalizes_with_ferrocat_runtime_syntax_policy() {
    let fixture = create_fixture_dir("selected-catalog-artifact-pseudo-ferrocat");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "You're {name}"
msgstr ""

msgid "Other"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("pseudo.po"),
        r#"msgid ""
msgstr ""
"Language: pseudo\n"
"#,
    )
    .expect("write pseudo");

    let request = CatalogArtifactSelectedRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "pseudo".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: Some("pseudo".to_owned()),
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: locale_dir.join("pseudo.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key("You''re {name}", None)],
    };
    let result = compile_catalog_artifact_selected(&request).expect("selected catalog artifact");
    let message = result
        .messages
        .get(&compiled_key("You''re {name}", None))
        .expect("pseudolocalized message");

    assert_eq!(result.messages.len(), 1);
    assert!(message.starts_with("[!! "));
    assert!(message.ends_with(" !!]"));
    assert!(message.contains("{name}"));
    assert_ne!(message, "You''re {name}");
    assert!(result.diagnostics.is_empty());
}

#[test]
fn compile_catalog_artifact_keeps_icu_compatibility_diagnostics_with_apostrophes() {
    let fixture = create_fixture_dir("catalog-artifact-apostrophe-compatibility");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Couldn't load {name}"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("de.po"),
        r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Couldn't load {name}"
msgstr "Konnte {firstName}'s Daten nicht laden"
"#,
    )
    .expect("write de");

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(
        !result
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "compile.invalid_icu_message")
    );
    assert!(
        result
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "icu.missing_argument"
                && diagnostic.source_key.message == "Couldn't load {name}"
                && diagnostic.locale == "de")
    );
    assert!(
        result
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "icu.extra_argument")
    );
}

#[test]
fn compile_catalog_artifact_accepts_runtime_valid_translation_when_source_msgid_cannot_parse() {
    let fixture = create_fixture_dir("catalog-artifact-apostrophe-source-invalid");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "{unclosed"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("de.po"),
        r#"msgid ""
msgstr ""
"Language: de\n"

msgid "{unclosed"
msgstr "John's Daten konnten nicht geladen werden"
"#,
    )
    .expect("write de");

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(!result.diagnostics.iter().any(|diagnostic| {
        diagnostic.code == "compile.invalid_icu_message"
            && diagnostic.source_key.message == "{unclosed"
            && diagnostic.locale == "de"
    }));
}

#[test]
fn compile_catalog_artifact_reports_icu_compatibility_diagnostics() {
    let fixture = create_fixture_dir("catalog-artifact-icu-compatibility");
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

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(
        result
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "icu.missing_argument"
                && diagnostic.source_key.message == "Hello {name}"
                && diagnostic.locale == "de")
    );
    assert!(
        result
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "icu.extra_argument")
    );
}

#[test]
fn compile_catalog_artifact_selected_returns_requested_ids_only() {
    let fixture = create_fixture_dir("catalog-artifact-selected");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Hello"
msgstr ""

msgid "Only source"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("de.po"),
        r#"msgid ""
msgstr ""
"Language: de\n"

msgid "Hello"
msgstr "Hallo"
"#,
    )
    .expect("write de");

    let request = CatalogArtifactSelectedRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key("Hello", None)],
    };
    let result = compile_catalog_artifact_selected(&request).expect("selected catalog artifact");

    assert_eq!(result.messages.len(), 1);
    assert_eq!(
        result
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hallo")
    );
    assert!(
        !result
            .messages
            .contains_key(&compiled_key("Only source", None))
    );
}

#[test]
fn selected_catalog_cache_reuses_parses_and_index_across_sidecars() {
    let fixture = create_fixture_dir("selected-catalog-cache-reuse");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_numbered_catalog(&locale_dir, "en", "", 64);
    write_numbered_catalog(&locale_dir, "de", "DE ", 64);
    let cache = CatalogCompilationCache::new(8);

    // Each distinct requested ID represents a separate module sidecar. The
    // counters are incremented at the actual parser and ID-index construction
    // sites, so this fails if either heavy operation is keyed by selection.
    for index in 0..64 {
        let message = format!("Message {index}");
        let request = selected_request(&fixture, &locale_dir, &message);
        let result = compile_catalog_artifact_selected_cached(&cache, &request)
            .expect("selected catalog artifact");
        assert_eq!(result.messages.len(), 1);
        let expected = format!("DE {message}");
        assert_eq!(
            result
                .messages
                .get(&compiled_key(&message, None))
                .map(String::as_str),
            Some(expected.as_str())
        );
    }

    assert_eq!(
        cache.statistics(),
        super::cache::CacheStatistics {
            parses: 2,
            index_builds: 1,
        }
    );
}

#[test]
fn selected_catalog_cache_metadata_fast_path_skips_file_reads_for_aged_catalogs() {
    let fixture = create_fixture_dir("selected-catalog-cache-metadata-fast-path");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_numbered_catalog(&locale_dir, "en", "", 16);
    write_numbered_catalog(&locale_dir, "de", "DE ", 16);
    let aged_mtime = SystemTime::now() - Duration::from_secs(10);
    restore_mtime(&locale_dir.join("en.po"), aged_mtime);
    restore_mtime(&locale_dir.join("de.po"), aged_mtime);
    // Allow both `mtime` and `ctime` to age past the 1-second racy window.
    thread::sleep(Duration::from_millis(1050));
    let cache = CatalogCompilationCache::new(8);

    for index in 0..16 {
        let message = format!("Message {index}");
        let request = selected_request(&fixture, &locale_dir, &message);
        let result = compile_catalog_artifact_selected_cached(&cache, &request)
            .expect("selected catalog artifact");
        let expected = format!("DE {message}");
        assert_eq!(
            result
                .messages
                .get(&compiled_key(&message, None))
                .map(String::as_str),
            Some(expected.as_str())
        );
    }

    assert_eq!(
        cache.file_reads(),
        2,
        "aged warm hits must validate metadata without re-reading catalog files"
    );
    assert_eq!(cache.metadata_hits(), 15);
    assert_eq!(
        cache.statistics(),
        super::cache::CacheStatistics {
            parses: 2,
            index_builds: 1,
        }
    );

    // Touching mtime without changing content falls back to content hash once,
    // reuses the parsed catalog without reparsing, and refreshes metadata once
    // `ctime` ages past the racy window so subsequent lookups hit the fast path.
    let touched_mtime = SystemTime::now() - Duration::from_secs(5);
    restore_mtime(&locale_dir.join("de.po"), touched_mtime);
    thread::sleep(Duration::from_millis(1050));
    let request = selected_request(&fixture, &locale_dir, "Message 0");
    compile_catalog_artifact_selected_cached(&cache, &request).expect("compile after touch");
    assert_eq!(cache.file_reads(), 4);
    assert_eq!(
        cache.statistics(),
        super::cache::CacheStatistics {
            parses: 2,
            index_builds: 1,
        }
    );
    compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("metadata hit after touch refresh");
    assert_eq!(cache.file_reads(), 4);
    assert_eq!(cache.metadata_hits(), 16);

    // In-place overwrite with identical byte length and restored mtime updates
    // `ctime` and must invalidate the warm metadata cache immediately.
    let original_de = fs::read_to_string(locale_dir.join("de.po")).expect("read de.po");
    let inplace_de = original_de.replace("DE Message 0", "CH Message 0");
    assert_eq!(original_de.len(), inplace_de.len());
    fs::write(locale_dir.join("de.po"), &inplace_de).expect("in-place write");
    restore_mtime(&locale_dir.join("de.po"), touched_mtime);
    let after_inplace = compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("compile after in-place equal-mtime overwrite");
    assert_eq!(
        after_inplace
            .messages
            .get(&compiled_key("Message 0", None))
            .map(String::as_str),
        Some("CH Message 0")
    );

    // Atomic rename replacement with identical byte length and restored mtime
    // changes the file identity (inode/dev) and must invalidate immediately.
    let replaced_de = inplace_de.replace("CH Message 0", "AT Message 0");
    assert_eq!(inplace_de.len(), replaced_de.len());
    let temp_de = locale_dir.join("de.po.next");
    fs::write(&temp_de, replaced_de).expect("write replacement");
    restore_mtime(&temp_de, touched_mtime);
    fs::rename(&temp_de, locale_dir.join("de.po")).expect("atomic rename replacement");

    let after_rename = compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("compile after atomic rename");
    assert_eq!(
        after_rename
            .messages
            .get(&compiled_key("Message 0", None))
            .map(String::as_str),
        Some("AT Message 0")
    );
    assert_eq!(cache.ready_len(), 1);
    let _ = fs::remove_dir_all(&fixture);
}

#[cfg(unix)]
#[test]
fn selected_catalog_cache_metadata_fast_path_enforces_revoked_read_permissions() {
    use std::os::unix::fs::PermissionsExt;

    let fixture = create_fixture_dir("selected-catalog-cache-revoked-read-perms");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    let aged_mtime = SystemTime::now() - Duration::from_secs(10);
    restore_mtime(&locale_dir.join("en.po"), aged_mtime);
    restore_mtime(&locale_dir.join("de.po"), aged_mtime);
    thread::sleep(Duration::from_millis(1050));

    let request = selected_request(&fixture, &locale_dir, "Hello");
    let cache = CatalogCompilationCache::new(8);
    compile_catalog_artifact_selected_cached(&cache, &request).expect("warm cache");
    compile_catalog_artifact_selected_cached(&cache, &request).expect("metadata hit");
    assert_eq!(cache.metadata_hits(), 1);

    let de_path = locale_dir.join("de.po");
    fs::set_permissions(&de_path, fs::Permissions::from_mode(0o000)).expect("revoke read perms");
    let result = compile_catalog_artifact_selected_cached(&cache, &request);
    fs::set_permissions(&de_path, fs::Permissions::from_mode(0o600)).expect("restore read perms");

    // Root users bypass mode-bit checks; non-root callers must observe ReadFile(PermissionDenied).
    if unsafe { libc::geteuid() } != 0 {
        assert!(
            matches!(
                result,
                Err(crate::PalamedesError::ReadFile { ref source, .. })
                    if source.kind() == std::io::ErrorKind::PermissionDenied
            ),
            "warm cache must enforce revoked read permissions, got: {result:?}"
        );
    }
    let _ = fs::remove_dir_all(&fixture);
}

#[test]
fn selected_catalog_cache_racy_window_invalidates_rapid_same_size_writes() {
    let fixture = create_fixture_dir("selected-catalog-cache-racy-window");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    let request = selected_request(&fixture, &locale_dir, "Hello");
    let cache = CatalogCompilationCache::new(8);

    let first = compile_catalog_artifact_selected_cached(&cache, &request).expect("first compile");
    assert_eq!(
        first
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hallo")
    );
    assert_eq!(cache.metadata_hits(), 0);

    // Overwrite in place with exact same byte length and restored mtime while
    // still inside the 1-second racy window.
    let de_path = locale_dir.join("de.po");
    let original_mtime = fs::metadata(&de_path)
        .expect("de metadata")
        .modified()
        .expect("de mtime");
    write_test_catalog(&locale_dir, "de", &[("Hello", "Salut")]);
    restore_mtime(&de_path, original_mtime);

    let second = compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("second compile after rapid write");
    assert_eq!(
        second
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Salut")
    );
    assert_eq!(cache.metadata_hits(), 0);
    let _ = fs::remove_dir_all(&fixture);
}

#[test]
fn selected_catalog_cache_metadata_fast_path_handles_multi_catalog_and_missing_transitions() {
    let fixture = create_fixture_dir("selected-catalog-cache-multi-and-missing");
    let app_dir = fixture.join("locales/app");
    let admin_dir = fixture.join("locales/admin");
    fs::create_dir_all(&app_dir).expect("app dir");
    fs::create_dir_all(&admin_dir).expect("admin dir");
    write_test_catalog(&app_dir, "en", &[("Hello", "")]);
    write_test_catalog(&app_dir, "de", &[("Hello", "Hallo")]);
    write_test_catalog(&admin_dir, "en", &[("Admin", "")]);
    write_test_catalog(&admin_dir, "de", &[("Admin", "Verwaltung")]);
    let aged_mtime = SystemTime::now() - Duration::from_secs(10);
    for path in [
        app_dir.join("en.po"),
        app_dir.join("de.po"),
        admin_dir.join("en.po"),
        admin_dir.join("de.po"),
    ] {
        restore_mtime(&path, aged_mtime);
    }
    thread::sleep(Duration::from_millis(1050));

    let make_config = || CatalogArtifactConfig {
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
                path: "locales/admin/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            },
        ],
    };
    let app_req = CatalogArtifactSelectedRequest {
        config: make_config(),
        resource_path: app_dir.join("de.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key("Hello", None)],
    };
    let admin_req = CatalogArtifactSelectedRequest {
        config: make_config(),
        resource_path: admin_dir.join("de.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key("Admin", None)],
    };
    let cache = CatalogCompilationCache::new(8);

    // Cold compiles for both catalogs.
    let app_first = compile_catalog_artifact_selected_cached(&cache, &app_req).expect("app first");
    assert_eq!(
        app_first
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hallo")
    );
    let admin_first =
        compile_catalog_artifact_selected_cached(&cache, &admin_req).expect("admin first");
    assert_eq!(
        admin_first
            .messages
            .get(&compiled_key("Admin", None))
            .map(String::as_str),
        Some("Verwaltung")
    );
    assert_eq!(cache.file_reads(), 4);

    // Interleaved warm hits for both catalogs must not collide in metadata index.
    for _ in 0..2 {
        compile_catalog_artifact_selected_cached(&cache, &app_req).expect("app warm");
        compile_catalog_artifact_selected_cached(&cache, &admin_req).expect("admin warm");
    }
    assert_eq!(cache.file_reads(), 4);
    assert_eq!(cache.metadata_hits(), 4);

    // Deleting the fallback (`app/en.po`) must invalidate instead of serving stale data.
    fs::remove_file(app_dir.join("en.po")).expect("remove en");
    assert!(
        compile_catalog_artifact_selected_cached(&cache, &app_req).is_err(),
        "deleting a fallback catalog must invalidate the metadata fast path"
    );

    // Restoring `app/en.po` and deleting the primary (`app/de.po`) must report missing.
    write_test_catalog(&app_dir, "en", &[("Hello", "")]);
    restore_mtime(&app_dir.join("en.po"), aged_mtime);
    fs::remove_file(app_dir.join("de.po")).expect("remove de");
    assert!(
        matches!(
            compile_catalog_artifact_selected_cached(&cache, &app_req),
            Err(crate::PalamedesError::CatalogFileNotFound { .. })
        ),
        "deleting the primary catalog must return CatalogFileNotFound"
    );

    let _ = fs::remove_dir_all(&fixture);
}

#[test]
fn selected_catalog_cache_invalidates_equal_mtime_content_replacement() {
    let fixture = create_fixture_dir("selected-catalog-cache-content-replacement");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    let request = selected_request(&fixture, &locale_dir, "Hello");
    let cache = CatalogCompilationCache::new(8);

    let first = compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("first selected catalog artifact");
    assert_eq!(
        first
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Hallo")
    );

    let de_catalog = locale_dir.join("de.po");
    let original_mtime = fs::metadata(&de_catalog)
        .expect("catalog metadata")
        .modified()
        .expect("catalog modified time");
    fs::write(&de_catalog, "this is not a catalog").expect("write malformed catalog");
    restore_mtime(&de_catalog, original_mtime);
    assert!(
        compile_catalog_artifact_selected_cached(&cache, &request).is_err(),
        "a changed malformed catalog must not be hidden behind the prior cached snapshot"
    );

    write_test_catalog(&locale_dir, "de", &[("Hello", "Guten Tag")]);
    restore_mtime(&de_catalog, original_mtime);

    let second = compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("updated selected catalog artifact");
    assert_eq!(
        second
            .messages
            .get(&compiled_key("Hello", None))
            .map(String::as_str),
        Some("Guten Tag")
    );
    assert_eq!(
        cache.ready_len(),
        1,
        "a changed catalog must replace, rather than retain, its superseded cache generation"
    );
    assert_eq!(
        cache.statistics(),
        super::cache::CacheStatistics {
            parses: 5,
            index_builds: 2,
        }
    );
}

#[test]
fn selected_catalog_cache_failures_do_not_consume_ready_capacity() {
    let fixture = create_fixture_dir("selected-catalog-cache-failure-capacity");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    write_test_catalog(&locale_dir, "fr", &[("Hello", "Bonjour")]);
    let cache = CatalogCompilationCache::new(1);
    let fr = selected_request_for_locale(&fixture, &locale_dir, "fr", "Hello");
    compile_catalog_artifact_selected_cached(&cache, &fr).expect("warm ready entry");

    fs::write(locale_dir.join("de.po"), "not a catalog").expect("write malformed catalog");
    let de = selected_request_for_locale(&fixture, &locale_dir, "de", "Hello");
    for _ in 0..3 {
        assert!(compile_catalog_artifact_selected_cached(&cache, &de).is_err());
    }
    assert_eq!(
        cache.ready_len(),
        1,
        "failed snapshots must not occupy the LRU"
    );
    compile_catalog_artifact_selected_cached(&cache, &fr).expect("hot ready entry survives");
    assert_eq!(
        cache.statistics(),
        super::cache::CacheStatistics {
            parses: 5,
            index_builds: 1,
        }
    );
}

#[test]
fn selected_catalog_cache_keeps_identical_builds_coalesced_under_capacity_pressure() {
    let fixture = create_fixture_dir("selected-catalog-cache-in-flight-capacity");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    write_test_catalog(&locale_dir, "fr", &[("Hello", "Bonjour")]);
    let cache = Arc::new(CatalogCompilationCache::new(1));
    let (started_tx, started_rx) = mpsc::sync_channel(2);
    let (release_tx, release_rx) = mpsc::sync_channel(1);
    let release_rx = Arc::new(Mutex::new(release_rx));
    cache.set_before_build_hook(Arc::new(move |locale| {
        if locale == "de" {
            started_tx.send(()).expect("report build start");
            release_rx
                .lock()
                .expect("release lock")
                .recv()
                .expect("release build");
        }
    }));

    let first_cache = Arc::clone(&cache);
    let first_fixture = fixture.clone();
    let first_dir = locale_dir.clone();
    let first = thread::spawn(move || {
        compile_catalog_artifact_selected_cached(
            &first_cache,
            &selected_request_for_locale(&first_fixture, &first_dir, "de", "Hello"),
        )
    });
    started_rx.recv().expect("first build started");
    compile_catalog_artifact_selected_cached(
        &cache,
        &selected_request_for_locale(&fixture, &locale_dir, "fr", "Hello"),
    )
    .expect("capacity pressure build");

    let second_cache = Arc::clone(&cache);
    let second_fixture = fixture;
    let second_dir = locale_dir;
    let second = thread::spawn(move || {
        compile_catalog_artifact_selected_cached(
            &second_cache,
            &selected_request_for_locale(&second_fixture, &second_dir, "de", "Hello"),
        )
    });
    assert!(
        matches!(
            started_rx.recv_timeout(Duration::from_millis(200)),
            Err(mpsc::RecvTimeoutError::Timeout)
        ),
        "an identical request must wait for the original in-flight build"
    );
    release_tx.send(()).expect("release first build");
    first.join().expect("first join").expect("first result");
    second.join().expect("second join").expect("second result");
    assert_eq!(
        cache.statistics(),
        super::cache::CacheStatistics {
            parses: 4,
            index_builds: 2,
        }
    );
}

#[test]
fn selected_catalog_cache_sync_race_builds_without_waiting_for_async_owner() {
    let fixture = create_fixture_dir("selected-catalog-cache-sync-race");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    let cache = Arc::new(CatalogCompilationCache::new(8));
    let (started_tx, started_rx) = mpsc::sync_channel(1);
    let (release_tx, release_rx) = mpsc::sync_channel(1);
    let release_rx = Arc::new(Mutex::new(release_rx));
    let first_build = Arc::new(AtomicBool::new(true));
    let first_build_for_hook = Arc::clone(&first_build);
    let release_rx_for_hook = Arc::clone(&release_rx);
    cache.set_before_build_hook(Arc::new(move |locale| {
        if locale == "de"
            && first_build_for_hook
                .compare_exchange(true, false, Ordering::AcqRel, Ordering::Acquire)
                .is_ok()
        {
            started_tx.send(()).expect("report async build start");
            release_rx_for_hook
                .lock()
                .expect("release lock")
                .recv()
                .expect("release async build");
        }
    }));

    let async_cache = Arc::clone(&cache);
    let async_fixture = fixture.clone();
    let async_locale_dir = locale_dir.clone();
    let async_thread = thread::spawn(move || {
        compile_catalog_artifact_selected_cached(
            &async_cache,
            &selected_request(&async_fixture, &async_locale_dir, "Hello"),
        )
    });
    started_rx.recv().expect("async build started");

    let sync_cache = Arc::clone(&cache);
    let sync_fixture = fixture;
    let sync_locale_dir = locale_dir;
    let (sync_result_tx, sync_result_rx) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let result = compile_catalog_artifact_selected_cached_without_waiting(
            &sync_cache,
            &selected_request(&sync_fixture, &sync_locale_dir, "Hello"),
        );
        sync_result_tx.send(result).expect("report sync result");
    });

    let sync_result = sync_result_rx
        .recv_timeout(Duration::from_millis(500))
        .expect("sync selected compile must not wait for async cache owner")
        .expect("sync selected compile");
    assert_eq!(sync_result.messages.len(), 1);
    release_tx.send(()).expect("release async build");
    async_thread
        .join()
        .expect("async join")
        .expect("async selected compile");
    assert_eq!(cache.ready_len(), 1);
}

#[test]
fn selected_catalog_cache_sync_race_does_not_hide_async_failure() {
    let fixture = create_fixture_dir("selected-catalog-cache-sync-failure-race");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    fs::write(locale_dir.join("de.po"), "not a catalog").expect("write malformed catalog");
    let cache = Arc::new(CatalogCompilationCache::new(8));
    let (started_tx, started_rx) = mpsc::sync_channel(1);
    let (release_tx, release_rx) = mpsc::sync_channel(1);
    let release_rx = Arc::new(Mutex::new(release_rx));
    let first_build = Arc::new(AtomicBool::new(true));
    let first_build_for_hook = Arc::clone(&first_build);
    let release_rx_for_hook = Arc::clone(&release_rx);
    cache.set_before_build_hook(Arc::new(move |locale| {
        if locale == "de"
            && first_build_for_hook
                .compare_exchange(true, false, Ordering::AcqRel, Ordering::Acquire)
                .is_ok()
        {
            started_tx.send(()).expect("report async build start");
            release_rx_for_hook
                .lock()
                .expect("release lock")
                .recv()
                .expect("release async build");
        }
    }));

    let async_cache = Arc::clone(&cache);
    let async_fixture = fixture.clone();
    let async_locale_dir = locale_dir.clone();
    let async_thread = thread::spawn(move || {
        compile_catalog_artifact_selected_cached(
            &async_cache,
            &selected_request(&async_fixture, &async_locale_dir, "Hello"),
        )
    });
    started_rx.recv().expect("async build started");

    let sync_cache = Arc::clone(&cache);
    let sync_fixture = fixture.clone();
    let sync_locale_dir = locale_dir.clone();
    let (sync_result_tx, sync_result_rx) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let result = compile_catalog_artifact_selected_cached_without_waiting(
            &sync_cache,
            &selected_request(&sync_fixture, &sync_locale_dir, "Hello"),
        );
        sync_result_tx.send(result).expect("report sync result");
    });

    assert!(
        sync_result_rx
            .recv_timeout(Duration::from_millis(500))
            .expect("sync selected compile must not wait for async owner")
            .is_err(),
        "the independent sync build must expose the malformed catalog"
    );
    release_tx.send(()).expect("release async build");
    assert!(
        async_thread.join().expect("async join").is_err(),
        "the async owner must retain its catalog failure"
    );
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    compile_catalog_artifact_selected_cached(
        &cache,
        &selected_request(&fixture, &locale_dir, "Hello"),
    )
    .expect("a failed in-flight build must not poison retries");
}

#[test]
fn selected_catalog_cache_cleans_up_an_unwinding_in_flight_build() {
    let fixture = create_fixture_dir("selected-catalog-cache-panic-cleanup");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    write_test_catalog(&locale_dir, "en", &[("Hello", "")]);
    write_test_catalog(&locale_dir, "de", &[("Hello", "Hallo")]);
    let cache = CatalogCompilationCache::new(1);
    cache.set_before_build_hook(Arc::new(|locale| {
        if locale == "de" {
            panic!("test-only build interruption");
        }
    }));
    let request = selected_request(&fixture, &locale_dir, "Hello");
    assert!(
        catch_unwind(AssertUnwindSafe(|| {
            compile_catalog_artifact_selected_cached(&cache, &request)
        }))
        .is_err()
    );

    cache.clear_before_build_hook();
    compile_catalog_artifact_selected_cached(&cache, &request)
        .expect("retry after unwinding build");
    assert_eq!(cache.ready_len(), 1);
}

#[test]
fn compile_catalog_artifact_selected_reports_icu_compatibility_diagnostics() {
    let fixture = create_fixture_dir("catalog-artifact-selected-icu-compatibility");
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

    let request = CatalogArtifactSelectedRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key("Hello {name}", None)],
    };
    let result = compile_catalog_artifact_selected(&request).expect("selected catalog artifact");

    assert_eq!(result.messages.len(), 1);
    assert!(
        result
            .diagnostics
            .iter()
            .any(|diagnostic| diagnostic.code == "icu.missing_argument")
    );
}

#[test]
fn compile_catalog_artifact_reports_runtime_unsupported_formatter_kinds() {
    let fixture = create_fixture_dir("catalog-artifact-runtime-unsupported-kinds");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    let source_entries = unsupported_runtime_formatter_kind_messages()
        .into_iter()
        .map(|message| (message, ""))
        .collect::<Vec<_>>();
    write_test_catalog(&locale_dir, "en", &source_entries);
    write_test_catalog(&locale_dir, "de", &[]);

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");
    let diagnostics = result
        .diagnostics
        .iter()
        .filter(|diagnostic| diagnostic.code == "icu.unsupported_formatter_kind")
        .collect::<Vec<_>>();

    assert_eq!(diagnostics.len(), 4);
    assert!(diagnostics.iter().all(|diagnostic| {
        diagnostic.severity == CatalogArtifactDiagnosticSeverity::Error && diagnostic.locale == "en"
    }));
    assert_eq!(
        diagnostics
            .iter()
            .map(|diagnostic| diagnostic.source_key.message.as_str())
            .collect::<BTreeSet<_>>(),
        unsupported_runtime_formatter_kind_messages()
            .into_iter()
            .collect::<BTreeSet<_>>()
    );
    assert_eq!(result.missing.len(), 4);
    assert!(
        result
            .missing
            .iter()
            .all(|missing| missing.resolved_locale.as_deref() == Some("en"))
    );
}

#[test]
fn compile_catalog_artifact_selected_reports_runtime_unsupported_formatter_kinds() {
    let fixture = create_fixture_dir("catalog-artifact-selected-runtime-unsupported-kinds");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    let source_entries = unsupported_runtime_formatter_kind_messages()
        .into_iter()
        .map(|message| (message, ""))
        .collect::<Vec<_>>();
    let mut source_entries_with_unselected = source_entries.clone();
    source_entries_with_unselected.push(("Unselected {items, list}", ""));
    write_test_catalog(&locale_dir, "en", &source_entries_with_unselected);
    write_test_catalog(&locale_dir, "de", &[]);

    let request = CatalogArtifactSelectedRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
        compiled_ids: unsupported_runtime_formatter_kind_messages()
            .into_iter()
            .map(|message| compiled_key(message, None))
            .collect(),
    };
    let result = compile_catalog_artifact_selected(&request).expect("selected catalog artifact");
    let diagnostics = result
        .diagnostics
        .iter()
        .filter(|diagnostic| diagnostic.code == "icu.unsupported_formatter_kind")
        .collect::<Vec<_>>();

    assert_eq!(result.messages.len(), 4);
    assert_eq!(diagnostics.len(), 4);
    assert!(
        diagnostics
            .iter()
            .all(|diagnostic| diagnostic.source_key.message != "Unselected {items, list}")
    );
    assert!(diagnostics.iter().all(|diagnostic| {
        diagnostic.severity == CatalogArtifactDiagnosticSeverity::Error && diagnostic.locale == "en"
    }));
    assert_eq!(
        diagnostics
            .iter()
            .map(|diagnostic| diagnostic.source_key.message.as_str())
            .collect::<BTreeSet<_>>(),
        unsupported_runtime_formatter_kind_messages()
            .into_iter()
            .collect::<BTreeSet<_>>()
    );
}

#[test]
fn compile_catalog_artifact_reports_runtime_unsupported_formatter_styles() {
    let fixture = create_fixture_dir("catalog-artifact-runtime-unsupported-styles");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    write_test_catalog(
        &locale_dir,
        "en",
        &[
            ("Compact {amount, number, ::compact-short}", ""),
            ("Bare currency {amount, number, currency/EUR}", ""),
            ("Pattern {when, date, yyyy-MM-dd}", ""),
        ],
    );
    write_test_catalog(
        &locale_dir,
        "de",
        &[
            (
                "Compact {amount, number, ::compact-short}",
                "Kompakt {amount, number, ::compact-short}",
            ),
            (
                "Bare currency {amount, number, currency/EUR}",
                "Bare Waehrung {amount, number, currency/EUR}",
            ),
            (
                "Pattern {when, date, yyyy-MM-dd}",
                "Muster {when, date, yyyy-MM-dd}",
            ),
        ],
    );

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");
    let diagnostics = result
        .diagnostics
        .iter()
        .filter(|diagnostic| diagnostic.code == "icu.unsupported_formatter_style")
        .collect::<Vec<_>>();

    assert_eq!(diagnostics.len(), 3);
    assert!(diagnostics.iter().all(|diagnostic| {
        diagnostic.severity == CatalogArtifactDiagnosticSeverity::Error && diagnostic.locale == "de"
    }));
    assert!(
        diagnostics
            .iter()
            .any(|diagnostic| diagnostic.source_key.message
                == "Compact {amount, number, ::compact-short}")
    );
    assert!(
        diagnostics
            .iter()
            .any(|diagnostic| diagnostic.source_key.message
                == "Bare currency {amount, number, currency/EUR}")
    );
    assert!(
        diagnostics
            .iter()
            .any(|diagnostic| diagnostic.source_key.message == "Pattern {when, date, yyyy-MM-dd}")
    );
}

#[test]
fn compile_catalog_artifact_allows_supported_runtime_formatter_subset() {
    let fixture = create_fixture_dir("catalog-artifact-runtime-supported-formatters");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    let message = concat!(
        "Values {plain, number} {percent, number, percent} ",
        "{integer, number, integer} {percentSkeleton, number, ::percent} ",
        "{integerSkeleton, number, ::integer} {currency, number, ::currency/EUR} ",
        "{datePlain, date} {dateShort, date, short} {dateMedium, date, medium} ",
        "{dateLong, date, long} {dateFull, date, full} {timePlain, time} ",
        "{timeShort, time, short} {timeMedium, time, medium} {timeLong, time, long} ",
        "{timeFull, time, full}"
    );

    write_test_catalog(&locale_dir, "en", &[(message, "")]);
    write_test_catalog(&locale_dir, "de", &[(message, message)]);

    let request = CatalogArtifactRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
    };
    let result = compile_catalog_artifact(&request).expect("catalog artifact");

    assert!(!result.diagnostics.iter().any(|diagnostic| diagnostic.code
        == "icu.unsupported_formatter_kind"
        || diagnostic.code == "icu.unsupported_formatter_style"));
}

#[test]
fn compile_catalog_artifact_selected_accepts_runtime_literal_apostrophes() {
    let fixture = create_fixture_dir("catalog-artifact-selected-apostrophes");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");

    fs::write(
        locale_dir.join("en.po"),
        r#"msgid ""
msgstr ""
"Language: en\n"

msgid "Couldn't load applied rules"
msgstr ""
"#,
    )
    .expect("write en");

    fs::write(
        locale_dir.join("fr.po"),
        r#"msgid ""
msgstr ""
"Language: fr\n"

msgid "Couldn't load applied rules"
msgstr "Impossible d'ouvrir les regles"
"#,
    )
    .expect("write fr");

    let request = CatalogArtifactSelectedRequest {
        config: CatalogArtifactConfig {
            root_dir: fixture.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "fr".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "src/locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: locale_dir.join("fr.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key("Couldn''t load applied rules", None)],
    };
    let result = compile_catalog_artifact_selected(&request).expect("selected catalog artifact");

    assert_eq!(result.messages.len(), 1);
    assert_eq!(
        result
            .messages
            .get(&compiled_key("Couldn''t load applied rules", None))
            .map(String::as_str),
        // Literal apostrophes are emitted in escaped form, which the runtime
        // parser renders as a single apostrophe.
        Some("Impossible d''ouvrir les regles")
    );
    assert!(result.diagnostics.is_empty());
}

/// Cross-locks the two id derivations that have to agree for a runtime lookup
/// to resolve: the id the transform embeds in `getI18n()._("…")` and the key
/// [`compile_catalog_artifact`] derives from the extracted `msgid`.
///
/// Catalog texts are canonicalized into strict ICU quoting when they are
/// loaded, so the compiled key is always the hash of the canonicalized text.
/// The raw-ICU authoring surfaces (descriptor string literals and the
/// `<Trans message>` attribute) therefore only resolve when the transform
/// hashes the canonicalized text as well, while already-escaped authored text
/// has to keep the exact id it had before, because canonicalization is
/// idempotent.
#[test]
fn transform_lookup_ids_match_compiled_catalog_keys() {
    let source = r##"import { t } from "@palamedes/core/macro";
import { Trans } from "@palamedes/react/macro";

const descriptor = t({ message: "Don't greet {name}" }, { name });
const rich = <Trans message="Don't wave at {name}" />;
const authored = t`L'${title} est prêt`;
const colliding = <Trans>{user.name} vs {team.name}</Trans>;
const paired = t({ message: "You're {name}, aren't you?" }, { name });
const quoted = <Trans>Use &lt;name&gt; or <b>real <i>markup</i></b></Trans>;
"##;
    let scoped_source = scope_macro_test_source(source, "test.tsx");
    let extracted = crate::extract::extract_messages(&scoped_source, "test.tsx")
        .expect("apostrophe messages should extract");
    let transformed = crate::transform::transform_macros(
        &scoped_source,
        "test.tsx",
        Some(crate::transform::NativeTransformOptions {
            include_source_metadata: Some(true),
            ..crate::transform::NativeTransformOptions::default()
        }),
    )
    .expect("apostrophe messages should transform");

    // Raw-ICU surfaces stay raw in the catalog, authored text stays escaped.
    assert_eq!(
        extracted
            .iter()
            .map(|message| message.message.as_str())
            .collect::<Vec<_>>(),
        vec![
            "Don't greet {name}",
            "Don't wave at {name}",
            "L''{title} est prêt",
            "{name} vs {name_1}",
            "You're {name}, aren't you?",
            "Use '<name>' or <0>real <1>markup</1></0>",
        ]
    );

    let fixture = create_fixture_dir("catalog-artifact-transform-parity");
    let locale_dir = fixture.join("src/locales");
    fs::create_dir_all(&locale_dir).expect("locale dir");
    let source_entries = extracted
        .iter()
        .map(|message| (message.message.as_str(), ""))
        .collect::<Vec<_>>();
    let translations = extracted
        .iter()
        .map(|message| format!("DE {}", message.message))
        .collect::<Vec<_>>();
    let target_entries = extracted
        .iter()
        .zip(&translations)
        .map(|(message, translation)| (message.message.as_str(), translation.as_str()))
        .collect::<Vec<_>>();
    write_test_catalog(&locale_dir, "en", &source_entries);
    write_test_catalog(&locale_dir, "de", &target_entries);

    let config = |format| CatalogArtifactConfig {
        root_dir: fixture.to_string_lossy().into_owned(),
        locales: vec!["en".to_owned(), "de".to_owned()],
        source_locale: "en".to_owned(),
        fallback_locales: None,
        pseudo_locale: None,
        catalogs: vec![CatalogConfig {
            path: "src/locales/{locale}".to_owned(),
            format,
            source_locale: None,
        }],
    };
    assert_eq!(transformed.compiled_ids.len(), extracted.len());
    for format in [PalamedesCatalogFormat::Po, PalamedesCatalogFormat::Fcl] {
        if format == PalamedesCatalogFormat::Fcl {
            for locale in ["en", "de"] {
                let po = fs::read_to_string(locale_dir.join(format!("{locale}.po"))).unwrap();
                let fcl = crate::convert_catalog_content(
                    &po,
                    PalamedesCatalogFormat::Po,
                    format,
                    "en",
                    Some(locale),
                )
                .expect("convert quoted catalog to FCL");
                fs::write(locale_dir.join(format!("{locale}.fcl")), fcl).unwrap();
            }
        }
        let request = CatalogArtifactRequest {
            config: config(format),
            resource_path: locale_dir
                .join(format!("de.{}", format.extension()))
                .to_string_lossy()
                .into_owned(),
        };
        let result = compile_catalog_artifact(&request).expect("catalog artifact");
        assert!(result.diagnostics.is_empty(), "{:?}", result.diagnostics);

        let available = result.messages.keys().cloned().collect::<BTreeSet<_>>();
        let unreachable = transformed
            .compiled_ids
            .iter()
            .zip(&extracted)
            .filter(|(id, _)| !available.contains(*id))
            .map(|(id, message)| format!("{:?} -> {id}", message.message))
            .collect::<Vec<_>>();
        assert!(
            unreachable.is_empty(),
            "transform lookup ids missing from the compiled catalog {:?}: {unreachable:?}",
            available
        );

        // Each translation is actually reachable, not just present as some key.
        // Keep the expected canonical strings independent of Ferrocat's helper so
        // a future policy change cannot silently move both sides of this test.
        let expected_translations = [
            "DE Don''t greet {name}",
            "DE Don''t wave at {name}",
            "DE L''{title} est prêt",
            "DE {name} vs {name_1}",
            "DE You''re {name}, aren''t you?",
            "DE Use '<name>' or <0>real <1>markup</1></0>",
        ];
        for (id, expected) in transformed.compiled_ids.iter().zip(expected_translations) {
            assert_eq!(result.messages.get(id).map(String::as_str), Some(expected));
        }

        let audit = crate::audit_catalogs(crate::CatalogAuditRequest {
            config: config(format),
            locales: vec!["de".to_owned()],
            checks: crate::CatalogAuditCheckOptions {
                icu_syntax: Some(true),
                icu_compatibility: Some(true),
                ..Default::default()
            },
            metadata: Vec::new(),
        })
        .expect("audit quoted catalog");
        assert!(audit.diagnostics.is_empty(), "{:?}", audit.diagnostics);
    }

    // The raw-ICU surfaces resolve through the canonical form of their text ...
    assert_eq!(
        transformed.compiled_ids[0],
        compiled_key("Don''t greet {name}", None)
    );
    assert_eq!(
        transformed.compiled_ids[1],
        compiled_key("Don''t wave at {name}", None)
    );
    // ... while the escaped authored path keeps the id it already had, because
    // canonicalization is a fixed point there.
    assert_eq!(
        transformed.compiled_ids[2],
        compiled_key("L''{title} est prêt", None)
    );
    assert_eq!(
        transformed.compiled_ids[3],
        compiled_key("{name} vs {name_1}", None)
    );

    // The embedded runtime message text is untouched: only the key is derived
    // from the canonical form.
    assert!(
        transformed
            .code
            .contains(r#"message: "Don't greet {name}""#)
    );
    assert!(
        transformed
            .code
            .contains(r#"message={"Don't wave at {name}"}"#)
    );
}

fn create_fixture_dir(prefix: &str) -> PathBuf {
    let unique = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("time")
        .as_nanos();
    let dir = std::env::temp_dir().join(format!("palamedes-{prefix}-{unique}"));
    fs::create_dir_all(&dir).expect("create temp dir");
    dir
}

fn unsupported_runtime_formatter_kind_messages() -> [&'static str; 4] {
    [
        "Items {items, list}",
        "Elapsed {elapsed, duration}",
        "Updated {updated, ago}",
        "Owner {owner, name}",
    ]
}

fn write_test_catalog(locale_dir: &Path, locale: &str, entries: &[(&str, &str)]) {
    let mut catalog = format!("msgid \"\"\nmsgstr \"\"\n\"Language: {locale}\\n\"\n");

    for (msgid, msgstr) in entries {
        catalog.push('\n');
        catalog.push_str("msgid ");
        catalog.push_str(&po_string(msgid));
        catalog.push('\n');
        catalog.push_str("msgstr ");
        catalog.push_str(&po_string(msgstr));
        catalog.push('\n');
    }

    fs::write(locale_dir.join(format!("{locale}.po")), catalog).expect("write catalog");
}

fn selected_request(
    fixture: &Path,
    locale_dir: &Path,
    message: &str,
) -> CatalogArtifactSelectedRequest {
    CatalogArtifactSelectedRequest {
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
        resource_path: locale_dir.join("de.po").to_string_lossy().into_owned(),
        compiled_ids: vec![compiled_key(message, None)],
    }
}

fn selected_request_for_locale(
    fixture: &Path,
    locale_dir: &Path,
    locale: &str,
    message: &str,
) -> CatalogArtifactSelectedRequest {
    let mut request = selected_request(fixture, locale_dir, message);
    request.config.locales.push("fr".to_owned());
    request.resource_path = locale_dir
        .join(format!("{locale}.po"))
        .to_string_lossy()
        .into_owned();
    request
}

fn write_numbered_catalog(locale_dir: &Path, locale: &str, translation_prefix: &str, count: usize) {
    let mut catalog = format!("msgid \"\"\nmsgstr \"\"\n\"Language: {locale}\\n\"\n");
    for index in 0..count {
        let message = format!("Message {index}");
        let translation = format!("{translation_prefix}{message}");
        catalog.push_str(&format!(
            "\nmsgid {}\nmsgstr {}\n",
            po_string(&message),
            po_string(&translation)
        ));
    }
    fs::write(locale_dir.join(format!("{locale}.po")), catalog).expect("write numbered catalog");
}

fn restore_mtime(path: &Path, mtime: SystemTime) {
    fs::OpenOptions::new()
        .write(true)
        .open(path)
        .expect("catalog file")
        .set_times(std::fs::FileTimes::new().set_modified(mtime))
        .expect("restore catalog mtime");
}

fn po_string(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}

#[test]
fn compile_catalog_artifact_repeated_locale_mismatch_falls_through_to_later_catalog() {
    let root = create_fixture_dir("repeated-locale-fallthrough");
    let admin_dir = root.join("locales/admin");
    fs::create_dir_all(&admin_dir).expect("create admin dir");
    write_test_catalog(&admin_dir, "en", &[("Admin", "Admin")]);
    write_test_catalog(&admin_dir, "de", &[("Admin", "Verwaltung")]);

    let result = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: root.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![
                CatalogConfig {
                    path: "./locales/{locale}/{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                },
                CatalogConfig {
                    path: "locales/admin/{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                },
            ],
        },
        resource_path: admin_dir.join("de.po").to_string_lossy().into_owned(),
    })
    .expect("mismatched repeated-locale pattern must fall through to later catalog");

    assert_eq!(
        result.resolved_locale_chain,
        Some(vec!["de".to_owned(), "en".to_owned()])
    );
    assert_eq!(
        result.messages.get(&compiled_key("Admin", None)),
        Some(&"Verwaltung".to_owned())
    );
    let _ = fs::remove_dir_all(&root);
}

#[test]
fn compile_catalog_artifact_handles_adjacent_repeated_locales_and_dot_resource_paths() {
    let root = create_fixture_dir("adjacent-repeated-and-dot");
    let en_dir = root.join("en");
    fs::create_dir_all(&en_dir).expect("create en dir");
    fs::write(
        en_dir.join("enen.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
    )
    .expect("write enen.po");

    let adjacent = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: root.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "{locale}/{locale}{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: en_dir.join("enen.po").to_string_lossy().into_owned(),
    })
    .expect("adjacent repeated {locale}{locale} placeholder must match configured locale");
    assert_eq!(
        adjacent.messages.get(&compiled_key("Hello", None)),
        Some(&"Hello".to_owned())
    );

    let locales_dir = root.join("locales");
    fs::create_dir_all(&locales_dir).expect("create locales dir");
    write_test_catalog(&locales_dir, "en", &[("Greeting", "Hi")]);

    let dot_resource = format!("{}/./locales//en.po", root.display());
    let dot_result = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: root.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "./locales/{locale}".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: dot_resource,
    })
    .expect("harmless ./ and // segments in resource_path must normalize like catalog patterns");
    assert_eq!(
        dot_result.messages.get(&compiled_key("Greeting", None)),
        Some(&"Hi".to_owned())
    );

    let traversal_resource = format!("{}/locales/../locales/en.po", root.display());
    assert!(
        compile_catalog_artifact(&CatalogArtifactRequest {
            config: CatalogArtifactConfig {
                root_dir: root.to_string_lossy().into_owned(),
                locales: vec!["en".to_owned()],
                source_locale: "en".to_owned(),
                fallback_locales: None,
                pseudo_locale: None,
                catalogs: vec![CatalogConfig {
                    path: "./locales/{locale}".to_owned(),
                    format: PalamedesCatalogFormat::Po,
                    source_locale: None,
                }],
            },
            resource_path: traversal_resource,
        })
        .is_err(),
        "traversal segments in resource_path must never collapse into a match"
    );

    let _ = fs::remove_dir_all(&root);
}

#[test]
fn compile_catalog_artifact_rejects_fixed_catalog_path_without_locale_placeholder() {
    let root = create_fixture_dir("fixed-catalog-no-locale");
    fs::write(
        root.join("messages.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Hello\"\nmsgstr \"Hello\"\n",
    )
    .expect("write messages.po");

    let error = compile_catalog_artifact(&CatalogArtifactRequest {
        config: CatalogArtifactConfig {
            root_dir: root.to_string_lossy().into_owned(),
            locales: vec!["en".to_owned(), "de".to_owned()],
            source_locale: "en".to_owned(),
            fallback_locales: None,
            pseudo_locale: None,
            catalogs: vec![CatalogConfig {
                path: "messages".to_owned(),
                format: PalamedesCatalogFormat::Po,
                source_locale: None,
            }],
        },
        resource_path: root.join("messages.po").to_string_lossy().into_owned(),
    })
    .expect_err("fixed catalog path without {locale} must not pick an arbitrary locale");
    assert!(
        matches!(error, crate::PalamedesError::CouldNotResolveLocale { .. }),
        "expected CouldNotResolveLocale, got {error:?}"
    );
    let _ = fs::remove_dir_all(&root);
}

#[test]
fn compiles_catalogs_with_per_catalog_source_locale_and_isolates_cache_keys() {
    let root = create_fixture_dir("per-catalog-source-locale");
    let app_dir = root.join("locales/app");
    let blog_dir = root.join("locales/blog");
    fs::create_dir_all(&app_dir).expect("create app dir");
    fs::create_dir_all(&blog_dir).expect("create blog dir");

    // App catalog has default source locale `en`; `de` falls back to `en`.
    fs::write(
        app_dir.join("en.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Welcome\"\nmsgstr \"Welcome\"\n",
    )
    .expect("write app en");
    fs::write(
        app_dir.join("de.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Welcome\"\nmsgstr \"\"\n",
    )
    .expect("write app de");

    // Blog catalog overrides source locale to `de`; `en` falls back to `de`.
    fs::write(
        blog_dir.join("de.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: de\\n\"\n\nmsgid \"Willkommen\"\nmsgstr \"Willkommen\"\n",
    )
    .expect("write blog de");
    fs::write(
        blog_dir.join("en.po"),
        "msgid \"\"\nmsgstr \"\"\n\"Language: en\\n\"\n\nmsgid \"Willkommen\"\nmsgstr \"\"\n",
    )
    .expect("write blog en");

    let make_config = |blog_source_locale: Option<&str>| CatalogArtifactConfig {
        root_dir: root.to_string_lossy().into_owned(),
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
                source_locale: blog_source_locale.map(str::to_owned),
            },
        ],
    };

    // Compiling blog/en.po with `source_locale: Some("de")` resolves fallback chain `[en, de]`.
    let blog_en = compile_catalog_artifact(&CatalogArtifactRequest {
        config: make_config(Some("de")),
        resource_path: blog_dir.join("en.po").to_string_lossy().into_owned(),
    })
    .expect("compile blog en");
    assert_eq!(
        blog_en.resolved_locale_chain,
        Some(vec!["en".to_owned(), "de".to_owned()])
    );
    assert_eq!(blog_en.missing.len(), 1);
    assert_eq!(blog_en.missing[0].requested_locale, "en");
    assert_eq!(blog_en.missing[0].resolved_locale.as_deref(), Some("de"));

    // Compiling blog/de.po with `source_locale: Some("de")` treats `de` as the source locale (no missing messages).
    let blog_de = compile_catalog_artifact(&CatalogArtifactRequest {
        config: make_config(Some("de")),
        resource_path: blog_dir.join("de.po").to_string_lossy().into_owned(),
    })
    .expect("compile blog de");
    assert_eq!(blog_de.resolved_locale_chain, Some(vec!["de".to_owned()]));
    assert!(blog_de.missing.is_empty());

    // Selected compilation cache must not confuse configs that differ only in per-catalog `source_locale`.
    let cache = CatalogCompilationCache::new(8);
    let blog_key = compiled_key("Willkommen", None);
    let selected_with_de_source = compile_catalog_artifact_selected_cached(
        &cache,
        &CatalogArtifactSelectedRequest {
            config: make_config(Some("de")),
            resource_path: blog_dir.join("de.po").to_string_lossy().into_owned(),
            compiled_ids: vec![blog_key.clone()],
        },
    )
    .expect("selected compile with de source");
    assert_eq!(
        selected_with_de_source.resolved_locale_chain,
        Some(vec!["de".to_owned()])
    );
    assert!(selected_with_de_source.missing.is_empty());

    let selected_with_en_source = compile_catalog_artifact_selected_cached(
        &cache,
        &CatalogArtifactSelectedRequest {
            config: make_config(None),
            resource_path: blog_dir.join("de.po").to_string_lossy().into_owned(),
            compiled_ids: vec![blog_key],
        },
    )
    .expect("selected compile with default en source");
    assert_eq!(
        selected_with_en_source.resolved_locale_chain,
        Some(vec!["de".to_owned(), "en".to_owned()])
    );

    // SharedCatalogSet compiles both catalogs using their own effective source locales.
    let shared =
        super::SharedCatalogSet::load(make_config(Some("de")), &["en".to_owned(), "de".to_owned()]);
    let shared_app_de = shared
        .compile_catalog(0, "de", &app_dir.join("de.po"))
        .expect("shared app de");
    assert_eq!(shared_app_de.missing.len(), 1);
    assert_eq!(
        shared_app_de.missing[0].resolved_locale.as_deref(),
        Some("en")
    );
    let shared_blog_en = shared
        .compile_catalog(1, "en", &blog_dir.join("en.po"))
        .expect("shared blog en");
    assert_eq!(shared_blog_en.missing.len(), 1);
    assert_eq!(
        shared_blog_en.missing[0].resolved_locale.as_deref(),
        Some("de")
    );

    let _ = fs::remove_dir_all(&root);
}

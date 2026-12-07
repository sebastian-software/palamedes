use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde_json::{Value, json};

#[test]
fn native_globs_ignore_colliding_prefix_directories_inside_and_outside_the_project() {
    let fixture = fixture_dir("native-prefix-roots");
    let project = fixture.join("project");
    let shared = fixture.join("shared");
    fs::create_dir_all(project.join("app/foo")).unwrap();
    fs::create_dir_all(shared.join("foo")).unwrap();
    for (directory, label) in [(project.join("app"), "Inside"), (shared.clone(), "Outside")] {
        for suffix in ['a', 'b'] {
            fs::write(directory.join(format!("foo{suffix}.tsx")), format!("import {{ t }} from '@palamedes/core/macro'; export function title() {{ return t`{label} {suffix}`; }}\n")).unwrap();
        }
    }
    let absolute = |path: &Path| {
        let path = path.to_string_lossy();
        let portable = if cfg!(windows) {
            path.replace('\\', "/")
        } else {
            path.into_owned()
        };
        ferralk::ferralk_glob::escape_str(&portable)
    };
    for (pattern, selected, rejected) in [
        ("app/foo@(a|b).tsx".to_owned(), "Inside", "Outside"),
        ("app/foo*.tsx".to_owned(), "Inside", "Outside"),
        (
            format!("{}/foo@(a|b).tsx", absolute(&project.join("app"))),
            "Inside",
            "Outside",
        ),
        ("../shared/foo@(a|b).tsx".to_owned(), "Outside", "Inside"),
        (
            format!("{}/foo*.tsx", absolute(&shared)),
            "Outside",
            "Inside",
        ),
    ] {
        fs::write(project.join("palamedes.yaml"), format!("locales: [en]\nsource-locale: en\nsource-reference-root: config\ncatalogs:\n  - path: locales/{{locale}}\n    include: ['{pattern}']\n")).unwrap();
        let output = pmds(
            &project,
            &["extract", "--no-cache", "--fail-on-empty-catalog"],
        );
        assert!(output.status.success(), "{pattern}: {output:?}");
        let catalog = fs::read_to_string(project.join("locales/en.po")).unwrap();
        for suffix in ['a', 'b'] {
            assert!(
                catalog
                    .lines()
                    .any(|line| line == format!("msgid \"{selected} {suffix}\"")),
                "{pattern}: {catalog}"
            );
            assert!(
                !catalog
                    .lines()
                    .any(|line| line == format!("msgid \"{rejected} {suffix}\"")),
                "{pattern}: {catalog}"
            );
        }
    }
    fs::remove_dir_all(fixture).unwrap();
}

#[cfg(unix)]
#[test]
fn a_symlink_parent_include_extracts_the_filesystem_target_and_keeps_its_reference_spelling() {
    let fixture = fixture_dir("symlink-parent-source");
    let project = fixture.join("project");
    let external = fixture.join("external");
    fs::create_dir_all(&project).unwrap();
    fs::create_dir_all(external.join("target")).unwrap();
    fs::write(project.join("palamedes.yaml"), "locales: [en]\nsource-locale: en\nsource-reference-root: config\ncatalogs:\n  - path: locales/{locale}\n    include: [link/..]\n").unwrap();
    fs::write(
        project.join("local.ts"),
        "import {t} from '@palamedes/core/macro'; export function title() { return t`Local`; }\n",
    )
    .unwrap();
    fs::write(
        external.join("external.ts"),
        "import {t} from '@palamedes/core/macro'; export function title() { return t`External`; }\n",
    )
    .unwrap();
    std::os::unix::fs::symlink(external.join("target"), project.join("link")).unwrap();
    let output = pmds(
        &project,
        &["extract", "--no-cache", "--fail-on-empty-catalog"],
    );
    assert!(output.status.success(), "{output:?}");
    let catalog = fs::read_to_string(project.join("locales/en.po")).unwrap();
    assert!(
        catalog.lines().any(|line| line == "msgid \"External\""),
        "{catalog}"
    );
    assert!(
        !catalog.lines().any(|line| line == "msgid \"Local\""),
        "{catalog}"
    );
    assert!(catalog.contains("link/../external.ts"), "{catalog}");
    fs::remove_dir_all(fixture).unwrap();
}

#[test]
fn svelte_scripts_are_discovered_extracted_and_checked_by_the_native_cli() {
    let fixture = fixture_dir("svelte-scripts");
    write_project(
        &fixture,
        "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}\n    include: [src]\n",
        &[],
    );
    let source = fixture.join("src/View.svelte");
    fs::write(&source, "<script lang='ts'>\nimport {t} from '@palamedes/core/macro';\nconst label=t`Svelte source`;\n</script><p>{label}</p><style>p{color:red}</style>").unwrap();
    let output = pmds(&fixture, &["extract", "--no-cache"]);
    assert!(output.status.success(), "{output:?}");
    let catalog = fs::read_to_string(fixture.join("locales/en.po")).unwrap();
    assert!(catalog.contains("msgid \"Svelte source\""), "{catalog}");
    assert!(catalog.contains("src/View.svelte"), "{catalog}");
    assert!(
        pmds(&fixture, &["extract", "--check", "--no-cache"])
            .status
            .success()
    );
    fs::write(&source, "<script>import {t} from '@palamedes/core/macro';const label=t`Changed Svelte source`;</script>").unwrap();
    assert_eq!(
        pmds(&fixture, &["extract", "--check", "--no-cache"])
            .status
            .code(),
        Some(3)
    );
    fs::remove_dir_all(fixture).unwrap();
}

#[test]
fn vue_scripts_are_discovered_extracted_and_checked_by_the_native_cli() {
    let fixture = fixture_dir("vue-scripts");
    write_project(
        &fixture,
        "locales: [en]\nsource-locale: en\ncatalogs:\n  - path: locales/{locale}\n    include: [src]\n",
        &[],
    );
    let source = fixture.join("src/View.vue");
    fs::write(&source, "<template><p>{{ label }}</p></template>\n<script setup lang='ts'>\nimport {t} from '@palamedes/core/macro';\nconst label = t`Vue source`;\n</script>").unwrap();
    let output = pmds(&fixture, &["extract", "--no-cache"]);
    assert!(output.status.success(), "{output:?}");
    let catalog = fs::read_to_string(fixture.join("locales/en.po")).unwrap();
    assert!(catalog.contains("msgid \"Vue source\""), "{catalog}");
    assert!(catalog.contains("src/View.vue"), "{catalog}");
    let check = pmds(&fixture, &["extract", "--check", "--no-cache"]);
    assert!(check.status.success(), "{check:?}");
    fs::write(&source, "<script setup>import {t} from '@palamedes/core/macro'; const label=t`Changed Vue source`;</script>").unwrap();
    assert_eq!(
        pmds(&fixture, &["extract", "--check", "--no-cache"])
            .status
            .code(),
        Some(3)
    );
    fs::remove_dir_all(fixture).unwrap();
}

#[test]
fn reports_po_and_fcl_drift_without_mutating_catalogs() {
    let fixture = fixture_dir("po-fcl-drift");
    write_project(
        &fixture,
        r#"locales: [de]
source-locale: de
extract-cache: true
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [src]
  - path: catalogs/{locale}/messages
    format: fcl
    include: [src]
"#,
        &["Alpha", "Removed"],
    );
    let initial = pmds(&fixture, &["extract", "--no-cache"]);
    assert!(initial.status.success(), "{initial:?}");

    let po = fixture.join("locales/de/messages.po");
    let fcl = fixture.join("catalogs/de/messages.fcl");
    let fixed_mtime = UNIX_EPOCH + Duration::from_secs(1_000_000);
    for path in [&po, &fcl] {
        fs::File::options()
            .write(true)
            .open(path)
            .expect("open catalog")
            .set_modified(fixed_mtime)
            .expect("set catalog mtime");
    }
    let po_before = fs::read(&po).expect("read PO before check");
    let fcl_before = fs::read(&fcl).expect("read FCL before check");

    write_source(&fixture, &["Alpha changed", "Added"]);
    let cold = pmds(&fixture, &["extract", "--check", "--json", "--no-cache"]);
    assert_eq!(cold.status.code(), Some(3), "{cold:?}");
    let expected = json!({
        "schemaVersion": 1,
        "status": "drift",
        "catalogs": [
            { "path": "catalogs/de/messages.fcl", "change": "modified" },
            { "path": "locales/de/messages.po", "change": "modified" }
        ]
    });
    assert_eq!(json_stdout(&cold), expected);
    assert!(
        String::from_utf8_lossy(&cold.stderr)
            .contains("Catalog extraction check found drift in 2 catalog files"),
        "{cold:?}"
    );
    assert_catalog_unchanged(&po, &po_before, fixed_mtime);
    assert_catalog_unchanged(&fcl, &fcl_before, fixed_mtime);

    age_file(&fixture.join("src/messages.ts"));
    let check = pmds(&fixture, &["extract", "--check", "--json"]);
    assert_eq!(check.status.code(), Some(3), "{check:?}");
    assert_eq!(cold.stdout, check.stdout);
    assert!(!fixture.join(".palamedes").exists());
    assert_catalog_unchanged(&po, &po_before, fixed_mtime);
    assert_catalog_unchanged(&fcl, &fcl_before, fixed_mtime);

    let update = pmds(&fixture, &["extract"]);
    assert!(update.status.success(), "{update:?}");
    let cache = fixture.join(".palamedes/extract-cache.json");
    let cache_before = fs::read(&cache).expect("read cache after extract");
    let cache_mtime = fs::metadata(&cache).unwrap().modified().unwrap();
    let clean_mtime = UNIX_EPOCH + Duration::from_secs(2_000_000);
    let po_clean = fs::read(&po).expect("read clean PO");
    let fcl_clean = fs::read(&fcl).expect("read clean FCL");
    for path in [&po, &fcl] {
        fs::File::options()
            .write(true)
            .open(path)
            .expect("open clean catalog")
            .set_modified(clean_mtime)
            .expect("set clean catalog mtime");
    }
    let clean = pmds(&fixture, &["extract", "--check", "--json"]);
    assert!(clean.status.success(), "{clean:?}");
    assert_eq!(
        json_stdout(&clean),
        json!({ "schemaVersion": 1, "status": "clean", "catalogs": [] })
    );
    assert_catalog_unchanged(&po, &po_clean, clean_mtime);
    assert_catalog_unchanged(&fcl, &fcl_clean, clean_mtime);
    assert_catalog_unchanged(&cache, &cache_before, cache_mtime);

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn reports_missing_catalog_as_created_without_creating_parent_directories() {
    let fixture = fixture_dir("created");
    write_project(
        &fixture,
        r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: generated/deep/{locale}/messages
    format: po
    include: [src]
"#,
        &["Hello"],
    );

    let output = pmds(&fixture, &["extract", "--check", "--json"]);

    assert_eq!(output.status.code(), Some(3), "{output:?}");
    assert_eq!(
        json_stdout(&output),
        json!({
            "schemaVersion": 1,
            "status": "drift",
            "catalogs": [
                { "path": "generated/deep/de/messages.po", "change": "created" }
            ]
        })
    );
    let human = pmds(&fixture, &["extract", "--check"]);
    assert_eq!(human.status.code(), Some(3), "{human:?}");
    assert_eq!(
        String::from_utf8_lossy(&human.stdout),
        "Catalog drift detected:\n  create generated/deep/de/messages.po\n"
    );
    assert!(!fixture.join("generated").exists());
    assert!(
        !fixture.join(".git").exists(),
        "fixture intentionally runs outside Git"
    );

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn detects_formatting_only_drift_without_rewriting_the_catalog() {
    let fixture = fixture_dir("formatting");
    write_project(
        &fixture,
        r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [src]
"#,
        &["Hello"],
    );
    assert!(pmds(&fixture, &["extract"]).status.success());
    let catalog = fixture.join("locales/de/messages.po");
    let mut noncanonical = fs::read_to_string(&catalog).expect("read catalog");
    noncanonical.push('\n');
    fs::write(&catalog, &noncanonical).expect("write formatting drift");

    let output = pmds(&fixture, &["extract", "--check", "--json"]);

    assert_eq!(output.status.code(), Some(3), "{output:?}");
    assert_eq!(
        json_stdout(&output)["catalogs"],
        json!([{ "path": "locales/de/messages.po", "change": "modified" }])
    );
    assert_eq!(
        fs::read_to_string(&catalog).expect("read after check"),
        noncanonical
    );

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn force_clean_check_previews_obsolete_removal_without_applying_it() {
    let fixture = fixture_dir("force-clean");
    write_project(
        &fixture,
        r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [src]
"#,
        &["Removed"],
    );
    assert!(pmds(&fixture, &["extract"]).status.success());
    let catalog = fixture.join("locales/de/messages.po");
    let before = fs::read_to_string(&catalog).expect("read catalog");
    write_source(&fixture, &[]);

    let check = pmds(&fixture, &["extract", "--check", "--json", "--force-clean"]);

    assert_eq!(check.status.code(), Some(3), "{check:?}");
    assert_eq!(
        fs::read_to_string(&catalog).expect("read after check"),
        before
    );
    let apply = pmds(&fixture, &["extract", "--force-clean"]);
    assert!(apply.status.success(), "{apply:?}");
    assert!(
        !fs::read_to_string(&catalog)
            .expect("read after cleanup")
            .contains("Removed")
    );

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn fail_on_empty_catalog_stops_every_catalog_before_writes() {
    let fixture = fixture_dir("fail-on-empty-multiple");
    let populated_config = r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [src]
  - path: catalogs/{locale}/messages
    format: fcl
    include: [src]
"#;
    write_project(&fixture, populated_config, &["Original"]);
    let initial = pmds(&fixture, &["extract", "--no-cache"]);
    assert!(initial.status.success(), "{initial:?}");

    let po = fixture.join("locales/de/messages.po");
    let fcl = fixture.join("catalogs/de/messages.fcl");
    let fixed_mtime = UNIX_EPOCH + Duration::from_secs(3_000_000);
    let po_before = fs::read(&po).expect("read PO before guarded extraction");
    let fcl_before = fs::read(&fcl).expect("read FCL before guarded extraction");
    for path in [&po, &fcl] {
        fs::File::options()
            .write(true)
            .open(path)
            .expect("open catalog")
            .set_modified(fixed_mtime)
            .expect("set catalog mtime");
    }

    write_source(&fixture, &["Changed"]);
    fs::write(
        fixture.join("palamedes.yaml"),
        r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [src]
  - path: catalogs/{locale}/messages
    format: fcl
    include: [missing]
"#,
    )
    .expect("make the second catalog empty");

    let guarded = pmds(
        &fixture,
        &["extract", "--fail-on-empty-catalog", "--no-cache"],
    );

    assert_eq!(guarded.status.code(), Some(1), "{guarded:?}");
    let stderr = String::from_utf8_lossy(&guarded.stderr);
    assert!(
        stderr.contains("matched no source files (include: missing)"),
        "{guarded:?}"
    );
    assert!(stderr.contains("catalogs were not updated"), "{guarded:?}");
    assert_catalog_unchanged(&po, &po_before, fixed_mtime);
    assert_catalog_unchanged(&fcl, &fcl_before, fixed_mtime);

    let compatible_default = pmds(&fixture, &["extract", "--no-cache"]);
    assert!(
        compatible_default.status.success(),
        "{compatible_default:?}"
    );
    assert!(
        String::from_utf8_lossy(&compatible_default.stderr).contains(
            "Warning: catalog 'catalogs/{locale}/messages' matched no source files (include: missing); projecting an empty catalog."
        ),
        "{compatible_default:?}"
    );
    assert_ne!(fs::read(&po).expect("read updated PO"), po_before);
    assert_ne!(fs::read(&fcl).expect("read projected FCL"), fcl_before);

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn fail_on_empty_catalog_check_reports_json_without_mutating_the_catalog() {
    let fixture = fixture_dir("fail-on-empty-json");
    write_project(
        &fixture,
        r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [src]
"#,
        &["Existing"],
    );
    assert!(pmds(&fixture, &["extract", "--no-cache"]).status.success());
    let catalog = fixture.join("locales/de/messages.po");
    let fixed_mtime = UNIX_EPOCH + Duration::from_secs(4_000_000);
    let before = fs::read(&catalog).expect("read catalog before check");
    fs::File::options()
        .write(true)
        .open(&catalog)
        .expect("open catalog")
        .set_modified(fixed_mtime)
        .expect("set catalog mtime");
    fs::remove_file(fixture.join("src/messages.ts")).expect("remove source");

    let output = pmds(
        &fixture,
        &[
            "extract",
            "--check",
            "--json",
            "--fail-on-empty-catalog",
            "--no-cache",
        ],
    );

    assert_eq!(output.status.code(), Some(1), "{output:?}");
    let report = json_stdout(&output);
    assert_eq!(report["status"], "error");
    assert_eq!(report["catalogs"], json!([]));
    assert!(
        report["error"]["message"]
            .as_str()
            .is_some_and(|message| message.contains("catalogs were not updated")),
        "{report}"
    );
    assert_catalog_unchanged(&catalog, &before, fixed_mtime);

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn json_distinguishes_execution_errors_and_clap_rejects_invalid_combinations() {
    let fixture = fixture_dir("errors");
    fs::create_dir_all(&fixture).expect("create fixture");

    let failure = pmds(&fixture, &["extract", "--check", "--json"]);
    assert_eq!(failure.status.code(), Some(1), "{failure:?}");
    let report = json_stdout(&failure);
    assert_eq!(report["status"], "error");
    assert_eq!(report["catalogs"], json!([]));
    assert!(
        report["error"]["message"]
            .as_str()
            .is_some_and(|message| message.contains("Could not find a Palamedes config")),
        "{report}"
    );

    let watch = pmds(&fixture, &["extract", "--check", "--watch"]);
    assert_eq!(watch.status.code(), Some(2), "{watch:?}");
    assert!(
        String::from_utf8_lossy(&watch.stderr).contains("cannot be used with '--watch'"),
        "{watch:?}"
    );
    let json_without_check = pmds(&fixture, &["extract", "--json"]);
    assert_eq!(
        json_without_check.status.code(),
        Some(2),
        "{json_without_check:?}"
    );
    assert!(
        String::from_utf8_lossy(&json_without_check.stderr)
            .contains("the following required arguments were not provided"),
        "{json_without_check:?}"
    );

    fs::remove_dir_all(fixture).expect("cleanup fixture");
}

#[test]
fn extracts_sources_from_a_parent_sibling_directory() {
    let workspace = fixture_dir("parent-sibling");
    let web = workspace.join("web");
    let api = workspace.join("api");
    fs::create_dir_all(api.join("src")).expect("create sibling source directory");
    fs::create_dir_all(&web).expect("create configured project");
    fs::write(
        web.join("palamedes.yaml"),
        r#"locales: [de]
source-locale: de
extract-cache: false
catalogs:
  - path: locales/{locale}/messages
    format: po
    include: [../api/src]
"#,
    )
    .expect("write config");
    fs::write(
        api.join("src/messages.ts"),
        "import { t } from \"@palamedes/core/macro\";\nexport function message() { return t`Sibling API`; }\n",
    )
    .expect("write sibling source");

    let output = pmds(&web, &["extract", "--no-cache"]);

    assert!(output.status.success(), "{output:?}");
    let catalog =
        fs::read_to_string(web.join("locales/de/messages.po")).expect("read generated catalog");
    assert!(catalog.contains("msgid \"Sibling API\""), "{catalog}");

    fs::remove_dir_all(workspace).expect("cleanup fixture");
}

fn write_project(root: &Path, config: &str, messages: &[&str]) {
    fs::create_dir_all(root.join("src")).expect("create source directory");
    fs::write(root.join("palamedes.yaml"), config).expect("write config");
    write_source(root, messages);
}

fn write_source(root: &Path, messages: &[&str]) {
    let calls = messages
        .iter()
        .map(|message| format!("t`{message}`"))
        .collect::<Vec<_>>()
        .join(", ");
    fs::write(
        root.join("src/messages.ts"),
        format!(
            "import {{ t }} from \"@palamedes/core/macro\";\nexport function messages() {{ return [{calls}]; }}\n"
        ),
    )
    .expect("write source");
}

fn pmds(root: &Path, arguments: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_pmds"))
        .env(
            "PALAMEDES_UI_CATALOG_DIR",
            concat!(env!("OUT_DIR"), "/catalogs"),
        )
        .env("PALAMEDES_UI_LOCALE", "en")
        .args(arguments)
        .current_dir(root)
        .output()
        .expect("run pmds")
}

/// Parses the `--json` document, which always leads with `schemaVersion`.
fn json_stdout(output: &Output) -> Value {
    assert!(
        output.stdout.starts_with(b"{\n  \"schemaVersion\": 1,\n"),
        "schemaVersion is not the first field: {}",
        String::from_utf8_lossy(&output.stdout)
    );
    serde_json::from_slice(&output.stdout).unwrap_or_else(|error| {
        panic!(
            "parse JSON stdout: {error}\nstdout: {}\nstderr: {}",
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        )
    })
}

fn assert_catalog_unchanged(path: &Path, expected: &[u8], modified: SystemTime) {
    assert_eq!(fs::read(path).expect("read catalog after check"), expected);
    assert_eq!(
        fs::metadata(path)
            .expect("catalog metadata")
            .modified()
            .expect("catalog mtime"),
        modified
    );
}

fn age_file(path: &Path) {
    fs::File::options()
        .write(true)
        .open(path)
        .expect("open source")
        .set_modified(SystemTime::now() - Duration::from_secs(10))
        .expect("age source");
}

fn fixture_dir(name: &str) -> PathBuf {
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("system time")
        .as_nanos();
    std::env::temp_dir().join(format!(
        "palamedes-cli-extract-check-{name}-{}-{stamp}",
        std::process::id()
    ))
}

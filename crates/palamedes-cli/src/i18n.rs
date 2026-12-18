//! External, build-compiled CLI messages. No embedded catalogs or ICU parsing.

use std::sync::OnceLock;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Language {
    #[default]
    English,
    German,
    Spanish,
    French,
}

static LANGUAGE: OnceLock<Language> = OnceLock::new();
static CATALOG: OnceLock<palamedes_i18n::Catalog> = OnceLock::new();

pub fn initialize() -> Result<(), Box<dyn std::error::Error>> {
    let values = ["PALAMEDES_UI_LOCALE", "LC_ALL", "LC_MESSAGES", "LANG"].map(|name| {
        std::env::var_os(name).map(|value| value.into_string().unwrap_or_else(|_| "\0".to_owned()))
    });
    let language = select_language(values.iter().map(Option::as_deref));
    let locale = match language {
        Language::English => "en",
        Language::German => "de",
        Language::Spanish => "es",
        Language::French => "fr",
    };
    let mut locations = Vec::new();
    let mut load = || -> Result<palamedes_i18n::Catalog, Box<dyn std::error::Error>> {
        let directories = catalog_directories()?;
        let mut last_error: Option<palamedes_i18n::Error> = None;
        for (index, directory) in directories.iter().enumerate() {
            let path = directory.join(format!("{locale}.pmd.json"));
            locations.push(path.clone());
            match palamedes_i18n::Catalog::load(&path, locale, CATALOG_SCHEMA) {
                Ok(catalog) => return Ok(catalog),
                Err(error) if is_missing_catalog(&error) && index + 1 < directories.len() => {
                    last_error = Some(error);
                }
                Err(error) => return Err(Box::new(error)),
            }
        }
        Err(Box::new(last_error.expect(
            "at least one UI catalog directory is always checked",
        )))
    };
    let catalog = load().map_err(|cause| {
        let searched = if locations.is_empty() {
            "  (catalog directory could not be determined)".to_owned()
        } else {
            locations.iter().map(|path| format!("  {}", path.display())).collect::<Vec<_>>().join("\n")
        };
        // Catalog loading failed, so bootstrap diagnostics cannot use tr!.
        format!("could not load the UI language catalog for locale '{locale}'.\nSearched locations:\n{searched}\nCause: {cause}\nReinstall pmds together with its pmds-locales or share/palamedes/locales directory, or set PALAMEDES_UI_CATALOG_DIR to the directory containing matching <locale>.pmd.json files.\nFor source checkouts: cargo run does not refresh an older target/<profile>/pmds-locales directory. Rebuild the native platform package, or point PALAMEDES_UI_CATALOG_DIR at the current build-script out_dir/catalogs reported by cargo build -p palamedes-cli --message-format=json.")
    })?;
    let _ = CATALOG.set(catalog);
    let _ = LANGUAGE.set(language);
    Ok(())
}

fn catalog_directories() -> Result<Vec<std::path::PathBuf>, Box<dyn std::error::Error>> {
    if let Some(directory) =
        std::env::var_os("PALAMEDES_UI_CATALOG_DIR").filter(|value| !value.is_empty())
    {
        return Ok(vec![std::path::PathBuf::from(directory)]);
    }
    let executable = std::fs::canonicalize(std::env::current_exe()?)?;
    let exe_dir = executable
        .parent()
        .ok_or("CLI executable has no parent directory")?;
    let mut directories = vec![exe_dir.join("pmds-locales")];
    if let Some(prefix) = exe_dir.parent() {
        directories.push(prefix.join("share").join("palamedes").join("locales"));
    }
    Ok(directories)
}

fn is_missing_catalog(error: &palamedes_i18n::Error) -> bool {
    matches!(
        error,
        palamedes_i18n::Error::Io { source, .. }
            if source.kind() == std::io::ErrorKind::NotFound
    )
}

fn select_language<'a>(values: impl IntoIterator<Item = Option<&'a str>>) -> Language {
    let Some(value) = values
        .into_iter()
        .flatten()
        .map(str::trim)
        .find(|value| !value.is_empty())
    else {
        return Language::English;
    };
    let tag = value.split(['.', '@']).next().unwrap_or_default();
    let mut parts = tag.split(['-', '_']);
    let language = parts.next().unwrap_or_default();
    let region = parts.next();
    if parts.next().is_some()
        || region.is_some_and(|part| {
            !(part.len() == 2 && part.chars().all(|c| c.is_ascii_alphabetic())
                || part.len() == 3 && part.chars().all(|c| c.is_ascii_digit()))
        })
    {
        return Language::English;
    }
    match language.to_ascii_lowercase().as_str() {
        "de" => Language::German,
        "es" => Language::Spanish,
        "fr" => Language::French,
        _ => Language::English,
    }
}

pub fn language() -> Language {
    LANGUAGE.get().copied().unwrap_or_default()
}

pub fn catalog() -> &'static palamedes_i18n::Catalog {
    #[cfg(test)]
    return CATALOG.get_or_init(|| {
        palamedes_i18n::Catalog::load(
            concat!(env!("OUT_DIR"), "/catalogs/en.pmd.json"),
            "en",
            CATALOG_SCHEMA,
        )
        .expect("load external unit-test catalog")
    });
    #[cfg(not(test))]
    CATALOG
        .get()
        .expect("CLI catalog loaded before argument parsing")
}

include!(concat!(env!("OUT_DIR"), "/messages.rs"));

macro_rules! tr {
    ($($tokens:tt)*) => {
        translate!(crate::i18n::catalog(), $($tokens)*).expect("validated CLI catalog and arguments")
    };
}

#[cfg(test)]
mod tests {
    use super::{Language, select_language};

    #[test]
    fn posix_priority_normalization_and_default_are_deterministic() {
        for (values, expected) in [
            (
                [None, Some("de_DE.UTF-8@euro"), Some("es_ES"), None],
                Language::German,
            ),
            (
                [Some("es-MX"), Some("de_DE"), None, None],
                Language::Spanish,
            ),
            (
                [None, Some(""), Some("es_ES"), Some("de_DE")],
                Language::Spanish,
            ),
            (
                [None, Some("C.UTF-8"), Some("de_DE"), None],
                Language::English,
            ),
            (
                [None, Some("POSIX"), Some("de_DE"), None],
                Language::English,
            ),
            ([None, Some("fr_FR"), Some("de_DE"), None], Language::French),
            ([Some("fr-CA"), Some("de_DE"), None, None], Language::French),
            (
                [Some("it_IT"), Some("fr_FR"), None, None],
                Language::English,
            ),
            ([None, Some("de_!"), Some("es_ES"), None], Language::English),
            ([None, None, None, None], Language::English),
        ] {
            assert_eq!(select_language(values), expected);
        }
    }
}

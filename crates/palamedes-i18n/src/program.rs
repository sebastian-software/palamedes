//! Validated message programs in the form that rendering reads.
//!
//! [`crate::Instruction`] mirrors the catalog file. Loading turns it into steps
//! whose plural selectors are already parsed, so rendering never repeats that
//! work.

use std::collections::BTreeMap;

use icu_plurals::PluralCategory;

use crate::plural::{Number, Rules};
use crate::{Error, Instruction, PluralKind};

/// One operation of a program that passed [`crate::validate_program`].
#[derive(Debug)]
pub(crate) enum Step {
    Text(String),
    Argument(String),
    Select {
        name: String,
        options: BTreeMap<String, Vec<Step>>,
        other: Vec<Step>,
    },
    Plural(Plural),
    Pound,
}

#[derive(Debug)]
pub(crate) struct Plural {
    name: String,
    kind: PluralKind,
    offset: u32,
    /// Branches for exact values, keyed by [`Number::identity`].
    exact: Vec<((i128, u8), Vec<Step>)>,
    /// Branches for CLDR categories except `other`.
    categories: Vec<(PluralCategory, Vec<Step>)>,
    other: Vec<Step>,
}

impl Plural {
    fn branch(&self, number: Number, adjusted: Number, rules: &Rules) -> &[Step] {
        if !self.exact.is_empty() {
            let identity = number.identity();
            if let Some((_, branch)) = self.exact.iter().find(|(exact, _)| *exact == identity) {
                return branch;
            }
        }
        if self.categories.is_empty() {
            return &self.other;
        }
        let category = rules.category(self.kind, adjusted);
        self.categories
            .iter()
            .find(|(candidate, _)| *candidate == category)
            .map_or(&self.other, |(_, branch)| branch)
    }
}

/// Converts instructions that already passed validation.
pub(crate) fn prepare(program: Vec<Instruction>) -> Vec<Step> {
    program
        .into_iter()
        .map(|instruction| match instruction {
            Instruction::Text { value } => Step::Text(value),
            Instruction::Argument { name } => Step::Argument(name),
            Instruction::Select { name, mut options } => {
                let other = options.remove("other").expect("validated other branch");
                Step::Select {
                    name,
                    options: options
                        .into_iter()
                        .map(|(selector, branch)| (selector, prepare(branch)))
                        .collect(),
                    other: prepare(other),
                }
            }
            Instruction::Plural {
                name,
                kind,
                offset,
                mut options,
            } => {
                let other = prepare(options.remove("other").expect("validated other branch"));
                let mut exact = Vec::new();
                let mut categories = Vec::new();
                for (selector, branch) in options {
                    let branch = prepare(branch);
                    if let Some(value) = selector.strip_prefix('=') {
                        let number = Number::parse(value).expect("validated exact selector");
                        exact.push((number.identity(), branch));
                    } else {
                        let category = PluralCategory::get_for_cldr_string(&selector)
                            .expect("validated plural category");
                        categories.push((category, branch));
                    }
                }
                Step::Plural(Plural {
                    name,
                    kind,
                    offset,
                    exact,
                    categories,
                    other,
                })
            }
            Instruction::Pound => Step::Pound,
        })
        .collect()
}

/// Appends the rendered program. `values` holds exactly the message's arguments.
pub(crate) fn execute(
    program: &[Step],
    values: &[(&str, String)],
    rules: &Rules,
    output: &mut String,
    pound: Option<Number>,
) -> Result<(), Error> {
    for step in program {
        match step {
            Step::Text(value) => output.push_str(value),
            Step::Argument(name) => output.push_str(argument(values, name)),
            Step::Select {
                name,
                options,
                other,
            } => {
                let branch = options.get(argument(values, name)).unwrap_or(other);
                execute(branch, values, rules, output, pound)?;
            }
            Step::Plural(plural) => {
                let value = argument(values, &plural.name);
                let invalid = || Error::PluralArgument {
                    name: plural.name.clone(),
                    value: value.into(),
                };
                let number = Number::parse(value).ok_or_else(invalid)?;
                let adjusted = number.subtract(plural.offset).ok_or_else(invalid)?;
                let branch = plural.branch(number, adjusted, rules);
                execute(branch, values, rules, output, Some(adjusted))?;
            }
            Step::Pound => pound
                .expect("plural context validated before rendering")
                .write_to(output),
        }
    }
    Ok(())
}

fn argument<'a>(values: &'a [(&str, String)], name: &str) -> &'a str {
    values
        .iter()
        .find_map(|(candidate, value)| (*candidate == name).then_some(value.as_str()))
        .expect("arguments validated before rendering")
}

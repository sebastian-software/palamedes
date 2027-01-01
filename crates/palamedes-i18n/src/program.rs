//! Validated message programs in the form that rendering reads.
//!
//! [`crate::Instruction`] mirrors the catalog file. Loading turns it into steps
//! whose plural selectors are already parsed and whose argument names are
//! positions in the message's schema, so rendering never repeats that work.

use std::collections::BTreeMap;

use icu_plurals::PluralCategory;

use crate::plural::{Number, Rules};
use crate::{Error, Instruction, PluralKind};

/// One operation of a program that passed [`crate::validate_program`].
///
/// Choices are boxed because most steps are text or arguments.
#[derive(Debug)]
pub(crate) enum Step {
    Text(String),
    Argument(usize),
    Select(Box<Select>),
    Plural(Box<Plural>),
    Pound,
}

#[derive(Debug)]
pub(crate) struct Select {
    argument: usize,
    options: BTreeMap<String, Vec<Step>>,
    other: Vec<Step>,
}

#[derive(Debug)]
pub(crate) struct Plural {
    argument: usize,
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

/// The values of one render call, addressed by position in the schema.
pub(crate) struct Values<'a> {
    given: &'a [(&'a str, String)],
    /// Index into `given` for every schema position. Stays empty, and so
    /// unallocated, when the caller already uses the schema's order.
    order: Vec<usize>,
}

impl<'a> Values<'a> {
    /// Returns `None` unless the values name every argument exactly once.
    ///
    /// `arguments` is sorted and unique, which loading has checked.
    pub fn new(given: &'a [(&'a str, String)], arguments: &[&str]) -> Option<Self> {
        if given.len() != arguments.len() {
            return None;
        }
        let names = given.iter().map(|(name, _)| *name);
        if names.eq(arguments.iter().copied()) {
            let order = Vec::new();
            return Some(Self { given, order });
        }
        let mut order: Vec<_> = (0..given.len()).collect();
        order.sort_unstable_by_key(|&index| given[index].0);
        let names = order.iter().map(|&index| given[index].0);
        names
            .eq(arguments.iter().copied())
            .then_some(Self { given, order })
    }

    fn get(&self, argument: usize) -> (&'a str, &'a str) {
        let (name, value) = &self.given[self.order.get(argument).copied().unwrap_or(argument)];
        (name, value)
    }
}

/// Converts instructions that already passed validation against `arguments`.
pub(crate) fn prepare(program: Vec<Instruction>, arguments: &[&str]) -> Vec<Step> {
    let position = |name: String| {
        arguments
            .binary_search(&name.as_str())
            .expect("validated argument name")
    };
    program
        .into_iter()
        .map(|instruction| match instruction {
            Instruction::Text { value } => Step::Text(value),
            Instruction::Argument { name } => Step::Argument(position(name)),
            Instruction::Select { name, mut options } => {
                let other = options.remove("other").expect("validated other branch");
                Step::Select(Box::new(Select {
                    argument: position(name),
                    options: options
                        .into_iter()
                        .map(|(selector, branch)| (selector, prepare(branch, arguments)))
                        .collect(),
                    other: prepare(other, arguments),
                }))
            }
            Instruction::Plural {
                name,
                kind,
                offset,
                mut options,
            } => {
                let other = options.remove("other").expect("validated other branch");
                let mut exact = Vec::new();
                let mut categories = Vec::new();
                for (selector, branch) in options {
                    let branch = prepare(branch, arguments);
                    if let Some(value) = selector.strip_prefix('=') {
                        let number = Number::parse(value).expect("validated exact selector");
                        exact.push((number.identity(), branch));
                    } else {
                        let category = PluralCategory::get_for_cldr_string(&selector)
                            .expect("validated plural category");
                        categories.push((category, branch));
                    }
                }
                Step::Plural(Box::new(Plural {
                    argument: position(name),
                    kind,
                    offset,
                    exact,
                    categories,
                    other: prepare(other, arguments),
                }))
            }
            Instruction::Pound => Step::Pound,
        })
        .collect()
}

/// Appends the rendered program.
pub(crate) fn execute(
    program: &[Step],
    values: &Values<'_>,
    rules: &Rules,
    output: &mut String,
    pound: Option<Number>,
) -> Result<(), Error> {
    for step in program {
        match step {
            Step::Text(value) => output.push_str(value),
            Step::Argument(argument) => output.push_str(values.get(*argument).1),
            Step::Select(select) => {
                let (_, value) = values.get(select.argument);
                let branch = select.options.get(value).unwrap_or(&select.other);
                execute(branch, values, rules, output, pound)?;
            }
            Step::Plural(plural) => {
                let (name, value) = values.get(plural.argument);
                let invalid = || Error::PluralArgument {
                    name: name.into(),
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

//! Shared lowering helpers for authored JavaScript and JSX messages.
//!
//! Extraction owns catalog identity while transformation owns generated runtime
//! bindings. Both must derive the same names and source expressions.

use std::collections::{BTreeMap, HashMap, HashSet};

use ferrocat_icu::{extract_argument_names, extract_tag_names};
use oxc_ast::ast::{
    Expression, JSXAttributeItem, JSXAttributeValue, JSXChild, JSXElement, JSXExpression,
    JSXOpeningElement, ObjectExpression, ObjectPropertyKind, TemplateLiteral,
};
use oxc_span::GetSpan;

use crate::choice::{
    expression_offset_value, invalid_choice_option, invalid_offset, is_plural_format,
    jsx_offset_value, normalize_choice_option_key,
};
use crate::error::{PalamedesError, PalamedesResult};
use crate::icu_text::{escape_icu_choice_literal, escape_icu_literal, parse_runtime_icu};
use crate::jsx_entities::decode_jsx_entities;
use crate::jsx_message::{JsxMessagePart, clean_jsx_text, join_jsx_message_parts};
use crate::placeholder_name::{expression_name, jsx_expression_name};
use crate::source::{DiagnosticLocation, SourceLocator};
use crate::source_macros::MacroImports;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct SourceValue {
    pub(crate) expression: String,
    pub(crate) name: String,
}

pub(crate) struct LoweredJsxMessage {
    pub(crate) ends_with_placeholder: bool,
    pub(crate) message: String,
    pub(crate) values: Vec<SourceValue>,
    pub(crate) components: Vec<SourceValue>,
}

pub(crate) struct LoweredChoiceOptions {
    pub(crate) options: Vec<(String, String)>,
    pub(crate) values: Vec<SourceValue>,
    pub(crate) offset: Option<String>,
}

const CHOICE_VALUE_FALLBACK_NAME: &str = "value";

/// Names are shared only by bare identifier reads with no intervening expression.
/// Calls, property reads (including getters), and compound expressions may change
/// values, even when their source text is identical.
#[derive(Default)]
pub(crate) struct ValueNames {
    used: HashSet<String>,
    identifiers: HashMap<String, String>,
}

/// Returns the identifier a placeholder reads directly, ignoring parentheses.
pub(crate) fn bare_identifier<'a>(expr: &'a Expression<'_>) -> Option<&'a str> {
    match expr.without_parentheses() {
        Expression::Identifier(identifier) => Some(identifier.name.as_str()),
        _ => None,
    }
}

/// Returns the identifier a JSX placeholder reads directly, ignoring parentheses.
pub(crate) fn jsx_bare_identifier<'a>(expr: &'a JSXExpression<'_>) -> Option<&'a str> {
    expr.as_expression().and_then(bare_identifier)
}

/// Names one placeholder occurrence. `identifier` is the variable the
/// occurrence reads when it is a bare identifier; every other expression gets
/// its own name and ends sharing for identifiers read before it.
pub(crate) fn make_unique_value_name(
    preferred_name: String,
    identifier: Option<&str>,
    used_value_names: &mut ValueNames,
) -> String {
    if let Some(identifier) = identifier {
        if let Some(name) = used_value_names.identifiers.get(identifier) {
            return name.clone();
        }
    } else {
        // A call or getter can change identifiers read earlier in this message.
        used_value_names.identifiers.clear();
    }

    let mut name = preferred_name.clone();
    let mut suffix = 1usize;
    while !used_value_names.used.insert(name.clone()) {
        name = format!("{preferred_name}_{suffix}");
        suffix += 1;
    }
    if let Some(identifier) = identifier {
        used_value_names
            .identifiers
            .insert(identifier.to_owned(), name.clone());
    }
    name
}

pub(crate) fn expression_source(expr: &Expression<'_>, source: &str) -> Option<String> {
    let span = expr.span();
    source
        .get(span.start as usize..span.end as usize)
        .map(str::trim)
        .filter(|expression| !expression.is_empty())
        .map(ToOwned::to_owned)
}

pub(crate) fn jsx_expression_source(expr: &JSXExpression<'_>, source: &str) -> Option<String> {
    match expr {
        JSXExpression::EmptyExpression(_) => None,
        _ => {
            let span = expr.span();
            source
                .get(span.start as usize..span.end as usize)
                .map(str::trim)
                .filter(|expression| !expression.is_empty())
                .map(ToOwned::to_owned)
        }
    }
}

pub(crate) fn jsx_attribute_string_value(value: &JSXAttributeValue<'_>) -> Option<String> {
    match value {
        JSXAttributeValue::StringLiteral(literal) => {
            Some(decode_jsx_entities(literal.value.as_str()))
        }
        JSXAttributeValue::ExpressionContainer(container) => match &container.expression {
            JSXExpression::StringLiteral(literal) => Some(literal.value.to_string()),
            JSXExpression::TemplateLiteral(template) => {
                template.single_quasi().map(|value| value.to_string())
            }
            _ => None,
        },
        _ => None,
    }
}

pub(crate) fn jsx_attributes(opening_element: &JSXOpeningElement<'_>) -> BTreeMap<String, String> {
    let mut attrs = BTreeMap::new();
    for attr in &opening_element.attributes {
        let Some(attr) = attr.as_attribute() else {
            continue;
        };
        let key = attr.name.get_identifier().name.to_string();
        let Some(value) = attr.value.as_ref().and_then(jsx_attribute_string_value) else {
            continue;
        };
        attrs.insert(key, value);
    }
    attrs
}

pub(crate) fn lower_template(
    template: &TemplateLiteral<'_>,
    source: &str,
    macros: &MacroImports,
    syntax: &'static str,
    used_value_names: &mut ValueNames,
) -> PalamedesResult<(String, Vec<SourceValue>)> {
    let mut message = String::new();
    let mut values = Vec::new();

    for (index, quasi) in template.quasis.iter().enumerate() {
        let literal = quasi
            .value
            .cooked
            .map(|value| value.as_str())
            .unwrap_or_else(|| quasi.value.raw.as_str());
        message.push_str(&escape_icu_literal(literal));

        if let Some(expr) = template.expressions.get(index) {
            let Some(preferred_name) = expression_name(expr) else {
                return Err(nested_macro_placeholder(expr, source, macros)
                    .unwrap_or(PalamedesError::UnnamedPlaceholder { syntax }));
            };
            let expression =
                expression_source(expr, source).unwrap_or_else(|| preferred_name.clone());
            let name =
                make_unique_value_name(preferred_name, bare_identifier(expr), used_value_names);
            message.push('{');
            message.push_str(&name);
            message.push('}');
            push_unique_value(&mut values, SourceValue { expression, name });
        }
    }

    Ok((message, values))
}

/// Message macros that only make sense as complete sentences.
const NESTABLE_MESSAGE_MACROS: [&str; 4] = ["t", "plural", "select", "selectOrdinal"];

/// Explains a placeholder that is itself a message macro.
///
/// The generic unnamed-placeholder advice ("extract it into a variable")
/// would turn `${plural(...)}` into a sentence fragment, so nested macros get
/// their own error pointing at full-sentence branches. Matching the imported
/// name is enough here: any call with arguments has no stable placeholder
/// name, so only the wording of an existing error changes.
fn nested_macro_placeholder(
    expr: &Expression<'_>,
    source: &str,
    macros: &MacroImports,
) -> Option<PalamedesError> {
    let (name, start) = nested_message_macro_call(expr, macros)?;
    let (line, column) = SourceLocator::new(source).location(start as usize);
    Some(PalamedesError::NestedMacroPlaceholder {
        macro_name: name.to_owned(),
        line,
        column,
    })
}

/// Returns the local name and start offset of a `t`, `plural`, `select`, or
/// `selectOrdinal` call or tagged template. The local name resolves through
/// the module's macro imports, so an alias such as `plural as p` counts.
fn nested_message_macro_call<'a>(
    expr: &'a Expression<'_>,
    macros: &MacroImports,
) -> Option<(&'a str, u32)> {
    let (name, start) = match expr.without_parentheses() {
        Expression::CallExpression(call) => (call.callee_name()?, call.span.start),
        Expression::TaggedTemplateExpression(tagged) => match tagged.tag.without_parentheses() {
            Expression::Identifier(identifier) => (identifier.name.as_str(), tagged.span.start),
            _ => return None,
        },
        _ => return None,
    };
    macros
        .get(name)
        .is_some_and(|imported| NESTABLE_MESSAGE_MACROS.contains(&imported.imported_name.as_str()))
        .then_some((name, start))
}

/// JSX message macros that cannot appear inside another message.
const NESTABLE_JSX_MESSAGE_MACROS: [&str; 4] = ["Trans", "Plural", "Select", "SelectOrdinal"];

fn is_nested_jsx_message_macro(element: &JSXElement<'_>, macros: &MacroImports) -> bool {
    element
        .opening_element
        .name
        .get_identifier_name()
        .and_then(|name| macros.get(name.as_str()))
        .is_some_and(|imported| {
            NESTABLE_JSX_MESSAGE_MACROS.contains(&imported.imported_name.as_str())
        })
}

/// Lowers one choice branch. Only string and template literals are messages;
/// anything else would vanish from the catalog, so it fails at the branch.
fn lower_choice_branch(
    key: &str,
    value: &Expression<'_>,
    source: &str,
    macros: &MacroImports,
    used_value_names: &mut ValueNames,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
) -> PalamedesResult<(String, Vec<SourceValue>)> {
    match value.without_parentheses() {
        Expression::StringLiteral(literal) => Ok((
            escape_icu_choice_literal(literal.value.as_str()),
            Vec::new(),
        )),
        Expression::TemplateLiteral(template) => lower_template(
            template,
            source,
            macros,
            "choice option template expression",
            used_value_names,
        ),
        value => Err(unsupported_choice_branch(
            key, value, macros, macro_name, location,
        )),
    }
}

fn unsupported_choice_branch(
    key: &str,
    value: &Expression<'_>,
    macros: &MacroImports,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
) -> PalamedesError {
    let nested_start = match value {
        Expression::JSXElement(element) if is_nested_jsx_message_macro(element, macros) => {
            Some(element.span.start)
        }
        _ => nested_message_macro_call(value, macros).map(|(_, start)| start),
    };
    if let Some(start) = nested_start {
        return PalamedesError::NestedMessageMacro {
            location: location.format_offset(start as usize),
            branch: Some(key.to_owned()),
        };
    }

    let kind = match value {
        Expression::Identifier(_) => "an identifier",
        Expression::StaticMemberExpression(_)
        | Expression::ComputedMemberExpression(_)
        | Expression::PrivateFieldExpression(_) => "a member expression",
        Expression::JSXElement(_) => "a JSX element",
        Expression::JSXFragment(_) => "a JSX fragment",
        Expression::CallExpression(_) | Expression::NewExpression(_) => "a function call",
        Expression::TaggedTemplateExpression(_) => "a tagged template",
        Expression::ConditionalExpression(_) | Expression::LogicalExpression(_) => {
            "a conditional expression"
        }
        Expression::NumericLiteral(_)
        | Expression::BigIntLiteral(_)
        | Expression::BooleanLiteral(_)
        | Expression::NullLiteral(_) => "a non-string literal",
        _ => "a dynamic expression",
    };
    unsupported_choice_branch_at(key, kind, macro_name, location, value.span().start)
}

fn unsupported_choice_branch_at(
    key: &str,
    kind: &str,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
    start: u32,
) -> PalamedesError {
    PalamedesError::UnsupportedMacroSyntax {
        macro_name: macro_name.to_owned(),
        location: location.format_offset(start as usize),
        detail: format!(
            "the `{key}` branch is {kind}; every choice branch must be a string literal or template literal"
        ),
    }
}

/// Explains why a lowered message cannot render with the bindings its macro
/// generates, or returns `None` when it can.
///
/// Lowering escapes literal text, so every ICU argument in the message should
/// be a generated value and every rich-text tag a generated component.
pub(crate) fn lowered_message_problem<'a>(
    message: &str,
    values: impl IntoIterator<Item = &'a str>,
    components: impl IntoIterator<Item = &'a str>,
) -> Option<String> {
    let parsed = match parse_runtime_icu(message) {
        Ok(parsed) => parsed,
        Err(error) => {
            return Some(format!(
                "the lowered message `{message}` is not valid ICU ({error})"
            ));
        }
    };

    let values = values.into_iter().collect::<Vec<_>>();
    if let Some(argument) = extract_argument_names(&parsed)
        .into_iter()
        .find(|name| !values.contains(&name.as_str()))
    {
        return Some(format!(
            "the lowered message `{message}` references `{{{argument}}}`, but the macro supplies no value named `{argument}`"
        ));
    }

    let components = components.into_iter().collect::<Vec<_>>();
    extract_tag_names(&parsed)
        .into_iter()
        .find(|name| !components.contains(&name.as_str()))
        .map(|tag| {
            format!(
                "the lowered message `{message}` contains the rich-text tag `<{tag}>`, but the macro supplies no component named `{tag}`"
            )
        })
}

/// Fails with a located diagnostic when [`lowered_message_problem`] finds one.
pub(crate) fn check_lowered_message<'a>(
    message: &str,
    values: impl IntoIterator<Item = &'a str>,
    components: impl IntoIterator<Item = &'a str>,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
) -> PalamedesResult<()> {
    match lowered_message_problem(message, values, components) {
        Some(detail) => Err(PalamedesError::UnsupportedMacroSyntax {
            macro_name: macro_name.to_owned(),
            location: location.format(),
            detail,
        }),
        None => Ok(()),
    }
}

pub(crate) fn build_icu_message(
    format: &str,
    value_name: &str,
    options: &[(String, String)],
    offset: Option<&str>,
) -> String {
    let option_parts = options
        .iter()
        .map(|(key, value)| format!("{key} {{{value}}}"))
        .collect::<Vec<_>>()
        .join(" ");
    let offset_part = offset
        .map(|value| format!(" offset:{value}"))
        .unwrap_or_default();

    format!("{{{value_name}, {format},{offset_part} {option_parts}}}")
}

pub(crate) fn lower_choice_options_from_object(
    object: &ObjectExpression<'_>,
    source: &str,
    macros: &MacroImports,
    used_value_names: &mut ValueNames,
    format: &str,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
) -> PalamedesResult<LoweredChoiceOptions> {
    let mut options = Vec::new();
    let mut values = Vec::new();
    let mut offset = None;

    for property in &object.properties {
        let ObjectPropertyKind::ObjectProperty(property) = property else {
            return Err(unsupported_choice_options(
                "spread options cannot be read statically; list every choice branch in the options object",
                macro_name,
                location,
                property.span().start,
            ));
        };
        let Some(key) = property.key.static_name() else {
            return Err(unsupported_choice_options(
                "a computed option name cannot be read statically; name every choice branch with a static key such as `one` or `other`",
                macro_name,
                location,
                property.span.start,
            ));
        };
        let key = key.into_owned();
        if is_plural_format(format) && key == "offset" {
            offset = Some(
                expression_offset_value(&property.value)
                    .ok_or_else(|| invalid_offset(macro_name, location))?,
            );
            continue;
        }
        let Some(normalized_key) = normalize_choice_option_key(format, &key) else {
            return Err(invalid_choice_option(macro_name, location, &key));
        };
        let (value, option_values) = lower_choice_branch(
            &key,
            &property.value,
            source,
            macros,
            used_value_names,
            macro_name,
            location,
        )?;

        options.push((normalized_key, value));
        append_unique_values(&mut values, option_values);
    }

    Ok(LoweredChoiceOptions {
        options,
        values,
        offset,
    })
}

pub(crate) fn lower_jsx_choice_value_binding(
    opening_element: &JSXOpeningElement<'_>,
    source: &str,
    used_value_names: &mut ValueNames,
) -> Option<SourceValue> {
    for attr in &opening_element.attributes {
        let Some(attr) = attr.as_attribute() else {
            continue;
        };
        if attr.name.get_identifier().name != "value" {
            continue;
        }
        let Some(JSXAttributeValue::ExpressionContainer(container)) = attr.value.as_ref() else {
            continue;
        };

        let preferred_name = jsx_expression_name(&container.expression)
            .unwrap_or_else(|| CHOICE_VALUE_FALLBACK_NAME.to_string());
        let expression = jsx_expression_source(&container.expression, source)
            .unwrap_or_else(|| preferred_name.clone());
        let name = make_unique_value_name(
            preferred_name,
            jsx_bare_identifier(&container.expression),
            used_value_names,
        );
        return Some(SourceValue { expression, name });
    }

    None
}

/// Rejects spread attributes on a JSX choice macro. The spread object is only
/// known at runtime, so its branches would vanish from the message. Callers run
/// this before the `value` lookup, so a spread that carries `value` is reported
/// instead of the generic unsupported-shape error.
pub(crate) fn reject_jsx_choice_spread(
    opening_element: &JSXOpeningElement<'_>,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
) -> PalamedesResult<()> {
    match opening_element
        .attributes
        .iter()
        .find_map(|attr| match attr {
            JSXAttributeItem::SpreadAttribute(spread) => Some(spread.span.start),
            JSXAttributeItem::Attribute(_) => None,
        }) {
        Some(start) => Err(unsupported_choice_options(
            "spread attributes cannot be read statically; write the `value` and every choice branch as its own attribute",
            macro_name,
            location,
            start,
        )),
        None => Ok(()),
    }
}

fn unsupported_choice_options(
    detail: &str,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
    start: u32,
) -> PalamedesError {
    PalamedesError::UnsupportedMacroSyntax {
        macro_name: macro_name.to_owned(),
        location: location.format_offset(start as usize),
        detail: detail.to_owned(),
    }
}

pub(crate) fn lower_choice_options_from_jsx(
    opening_element: &JSXOpeningElement<'_>,
    source: &str,
    macros: &MacroImports,
    used_value_names: &mut ValueNames,
    format: &str,
    macro_name: &str,
    location: &(impl DiagnosticLocation + ?Sized),
) -> PalamedesResult<LoweredChoiceOptions> {
    let mut options = Vec::new();
    let mut values = Vec::new();
    let mut offset = None;

    reject_jsx_choice_spread(opening_element, macro_name, location)?;
    for attr in &opening_element.attributes {
        let Some(attr) = attr.as_attribute() else {
            continue;
        };
        let key = attr.name.get_identifier().name.to_string();
        if matches!(
            key.as_str(),
            // `key` is React's list key (react/jsx-key), not a branch.
            "id" | "message" | "comment" | "context" | "value" | "key"
        ) {
            continue;
        }
        if is_plural_format(format) && key == "offset" {
            offset = Some(
                attr.value
                    .as_ref()
                    .and_then(jsx_offset_value)
                    .ok_or_else(|| invalid_offset(macro_name, location))?,
            );
            continue;
        }
        let Some(normalized_key) = normalize_choice_option_key(format, &key) else {
            return Err(invalid_choice_option(macro_name, location, &key));
        };
        let unsupported = |kind: &str, start: u32| {
            unsupported_choice_branch_at(&key, kind, macro_name, location, start)
        };
        let (value, option_values) = match attr.value.as_ref() {
            None => return Err(unsupported("missing a value", attr.span.start)),
            Some(JSXAttributeValue::StringLiteral(literal)) => (
                escape_icu_choice_literal(&decode_jsx_entities(literal.value.as_str())),
                Vec::new(),
            ),
            Some(JSXAttributeValue::ExpressionContainer(container)) => {
                let Some(expression) = container.expression.as_expression() else {
                    return Err(unsupported("empty", container.span.start));
                };
                lower_choice_branch(
                    &key,
                    expression,
                    source,
                    macros,
                    used_value_names,
                    macro_name,
                    location,
                )?
            }
            Some(JSXAttributeValue::Element(element)) => {
                if is_nested_jsx_message_macro(element, macros) {
                    return Err(PalamedesError::NestedMessageMacro {
                        location: location.format_offset(element.span.start as usize),
                        branch: Some(key.clone()),
                    });
                }
                return Err(unsupported("a JSX element", element.span.start));
            }
            Some(JSXAttributeValue::Fragment(fragment)) => {
                return Err(unsupported("a JSX fragment", fragment.span.start));
            }
        };

        options.push((normalized_key, value));
        append_unique_values(&mut values, option_values);
    }

    Ok(LoweredChoiceOptions {
        options,
        values,
        offset,
    })
}

const MAX_JSX_NESTING_DEPTH: usize = 64;

pub(crate) fn lower_jsx_children(
    children: &[JSXChild<'_>],
    source: &str,
    macros: &MacroImports,
    component_expression: impl Fn(&JSXOpeningElement<'_>) -> PalamedesResult<String>,
) -> PalamedesResult<LoweredJsxMessage> {
    let mut used_value_names = ValueNames::default();
    let mut next_component_index = 0usize;

    lower_jsx_children_with_state(
        children,
        source,
        macros,
        &component_expression,
        &mut used_value_names,
        &mut next_component_index,
        0,
    )
}

fn lower_jsx_children_with_state<F>(
    children: &[JSXChild<'_>],
    source: &str,
    macros: &MacroImports,
    component_expression: &F,
    used_value_names: &mut ValueNames,
    next_component_index: &mut usize,
    depth: usize,
) -> PalamedesResult<LoweredJsxMessage>
where
    F: Fn(&JSXOpeningElement<'_>) -> PalamedesResult<String>,
{
    if depth > MAX_JSX_NESTING_DEPTH {
        return Err(PalamedesError::NestingTooDeep {
            context: "JSX message children",
            max_depth: MAX_JSX_NESTING_DEPTH,
        });
    }
    let mut parts = Vec::new();
    let mut values = Vec::new();
    let mut components = Vec::new();

    for child in children {
        match child {
            JSXChild::Text(text) => {
                let value = clean_jsx_text(text.value.as_str());
                if !value.is_empty() {
                    parts.push(JsxMessagePart::Text(value));
                }
            }
            JSXChild::ExpressionContainer(container) => match &container.expression {
                JSXExpression::EmptyExpression(_) => {}
                JSXExpression::StringLiteral(literal) => {
                    parts.push(JsxMessagePart::Text(literal.value.to_string()));
                }
                expr => {
                    let Some(preferred_name) = jsx_expression_name(expr) else {
                        return Err(expr
                            .as_expression()
                            .and_then(|expr| nested_macro_placeholder(expr, source, macros))
                            .unwrap_or(PalamedesError::UnnamedPlaceholder {
                                syntax: "JSX expression",
                            }));
                    };
                    let expression = jsx_expression_source(expr, source)
                        .unwrap_or_else(|| preferred_name.clone());
                    let name = make_unique_value_name(
                        preferred_name,
                        jsx_bare_identifier(expr),
                        used_value_names,
                    );
                    parts.push(JsxMessagePart::ValuePlaceholder(format!("{{{name}}}")));
                    push_unique_value(&mut values, SourceValue { expression, name });
                }
            },
            JSXChild::Element(element) => {
                let name = next_component_index.to_string();
                *next_component_index += 1;
                let inner = lower_jsx_children_with_state(
                    &element.children,
                    source,
                    macros,
                    component_expression,
                    used_value_names,
                    next_component_index,
                    depth + 1,
                )?;
                let is_empty = inner.message.is_empty();
                let value = if is_empty {
                    format!("<{name}/>")
                } else {
                    format!("<{name}>{}</{name}>", inner.message)
                };
                parts.push(JsxMessagePart::ComponentPlaceholder { value, is_empty });
                append_unique_values(&mut values, inner.values);
                components.push(SourceValue {
                    expression: component_expression(&element.opening_element)?,
                    name,
                });
                components.extend(inner.components);
            }
            JSXChild::Fragment(fragment) => {
                let inner = lower_jsx_children_with_state(
                    &fragment.children,
                    source,
                    macros,
                    component_expression,
                    used_value_names,
                    next_component_index,
                    depth + 1,
                )?;
                if !inner.message.is_empty() {
                    parts.push(JsxMessagePart::Message {
                        value: inner.message,
                        ends_with_placeholder: inner.ends_with_placeholder,
                    });
                }
                append_unique_values(&mut values, inner.values);
                components.extend(inner.components);
            }
            JSXChild::Spread(_) => {
                return Err(PalamedesError::UnnamedPlaceholder {
                    syntax: "JSX spread child",
                });
            }
        }
    }

    let joined = join_jsx_message_parts(&parts);
    Ok(LoweredJsxMessage {
        ends_with_placeholder: joined.ends_with_placeholder,
        message: joined.message,
        values,
        components,
    })
}

/// A repeated name always reads the same identifier, so the first spelling
/// (for example `(count)` before `count`) supplies the value.
fn push_unique_value(values: &mut Vec<SourceValue>, value: SourceValue) {
    if values.iter().any(|existing| existing.name == value.name) {
        return;
    }

    values.push(value);
}

fn append_unique_values(values: &mut Vec<SourceValue>, incoming: Vec<SourceValue>) {
    for value in incoming {
        push_unique_value(values, value);
    }
}

#[cfg(test)]
mod choice_branch_tests {
    //! Choice branches are lowered once and shared by extraction, the
    //! transform, and the runtime macro manifest. A branch the lowering cannot
    //! read must fail loudly in every consumer instead of disappearing from the
    //! message (#1372).

    use crate::error::PalamedesError;
    use crate::extract::extract_messages;
    use crate::{NativeTransformOptions, transform_macros};

    const FILENAME: &str = "view.tsx";
    const BODY_LINE: usize = 4;
    const BODY_COLUMN: usize = "  return ".len() + 1;

    enum Expected {
        Unsupported {
            macro_name: &'static str,
            kind: &'static str,
        },
        Nested,
    }

    struct Case {
        body: &'static str,
        key: &'static str,
        at: &'static str,
        expected: Expected,
    }

    fn module(body: &str) -> String {
        format!(
            "import {{ plural, select, selectOrdinal, t }} from \"@palamedes/core/macro\";\nimport {{ Plural, Select, SelectOrdinal, Trans }} from \"@palamedes/react/macro\";\nexport function view(count: number, gender: string, name: string, label: string, labels: {{ one: string }}) {{\n  return {body};\n}}\n"
        )
    }

    fn unsupported_cases() -> Vec<Case> {
        vec![
            Case {
                body: r##"plural(count, { one: ONE, other: "# items" })"##,
                key: "one",
                at: "ONE",
                expected: Expected::Unsupported {
                    macro_name: "plural",
                    kind: "an identifier",
                },
            },
            Case {
                body: r##"plural(count, { _0: t`nothing`, other: "# items" })"##,
                key: "_0",
                at: "t`nothing`",
                expected: Expected::Nested,
            },
            Case {
                body: r##"plural(count, { one: t({ message: "one item" }), other: "# items" })"##,
                key: "one",
                at: "t({",
                expected: Expected::Nested,
            },
            Case {
                body: r##"select(gender, { male: "he", female: "she", other: plural(count, { one: "# item", other: "# items" }) })"##,
                key: "other",
                at: "plural(count, { one",
                expected: Expected::Nested,
            },
            Case {
                body: r##"selectOrdinal(count, { one: select(gender, { male: "his", other: "their" }), other: "#th" })"##,
                key: "one",
                at: "select(gender",
                expected: Expected::Nested,
            },
            Case {
                body: r##"plural(count, { one: <b>one item</b>, other: "# items" })"##,
                key: "one",
                at: "<b>",
                expected: Expected::Unsupported {
                    macro_name: "plural",
                    kind: "a JSX element",
                },
            },
            Case {
                body: r##"plural(count, { one: labels.one, other: "# items" })"##,
                key: "one",
                at: "labels.one",
                expected: Expected::Unsupported {
                    macro_name: "plural",
                    kind: "a member expression",
                },
            },
            Case {
                body: r##"<Plural value={count} one={<b>one item</b>} other="# items" />"##,
                key: "one",
                at: "<b>",
                expected: Expected::Unsupported {
                    macro_name: "Plural",
                    kind: "a JSX element",
                },
            },
            Case {
                body: r##"<Plural value={count} one=<b>one item</b> other="# items" />"##,
                key: "one",
                at: "<b>",
                expected: Expected::Unsupported {
                    macro_name: "Plural",
                    kind: "a JSX element",
                },
            },
            Case {
                body: r##"<Select value={gender} male={label} other="they" />"##,
                key: "male",
                at: "label}",
                expected: Expected::Unsupported {
                    macro_name: "Select",
                    kind: "an identifier",
                },
            },
            Case {
                body: r##"<Select value={gender} male other="they" />"##,
                key: "male",
                at: "male",
                expected: Expected::Unsupported {
                    macro_name: "Select",
                    kind: "missing a value",
                },
            },
            Case {
                body: r##"<Plural value={count} one={<Trans>one item</Trans>} other="# items" />"##,
                key: "one",
                at: "<Trans>",
                expected: Expected::Nested,
            },
            Case {
                body: r##"<Plural value={count} _0=<Trans>no items</Trans> other="# items" />"##,
                key: "_0",
                at: "<Trans>",
                expected: Expected::Nested,
            },
            Case {
                body: r##"<Plural value={count} _0={t`nothing`} other="# items" />"##,
                key: "_0",
                at: "t`nothing`",
                expected: Expected::Nested,
            },
            Case {
                body: r##"<Select value={gender} male="he" other={plural(count, { one: "# item", other: "# items" })} />"##,
                key: "other",
                at: "plural(",
                expected: Expected::Nested,
            },
            Case {
                body: r##"<SelectOrdinal value={count} one={labels.one} other="#th" />"##,
                key: "one",
                at: "labels.one",
                expected: Expected::Unsupported {
                    macro_name: "SelectOrdinal",
                    kind: "a member expression",
                },
            },
        ]
    }

    fn branch_error_mismatch(case: &Case, error: &PalamedesError) -> Option<String> {
        let column = BODY_COLUMN + case.body.find(case.at).expect("case anchor");
        let location = format!("{FILENAME}:{BODY_LINE}:{column}");
        let key = case.key;
        let matched = match case.expected {
            Expected::Unsupported { macro_name, kind } => matches!(
                error,
                PalamedesError::UnsupportedMacroSyntax {
                    macro_name: actual_macro,
                    location: actual_location,
                    detail,
                } if actual_macro == macro_name
                    && *actual_location == location
                    && detail.contains(&format!("`{key}` branch"))
                    && detail.contains(kind)
            ),
            Expected::Nested => {
                matches!(
                    error,
                    PalamedesError::NestedMessageMacro {
                        location: actual_location,
                        branch: Some(branch),
                    } if *actual_location == location && branch == key
                ) && error
                    .to_string()
                    .contains(&format!("in the `{key}` branch"))
            }
        };
        (!matched).then(|| {
            let expected = match case.expected {
                Expected::Unsupported { kind, .. } => format!("UnsupportedMacroSyntax ({kind})"),
                Expected::Nested => "NestedMessageMacro".to_owned(),
            };
            format!("expected {expected} for `{key}` at {location}, got: {error}")
        })
    }

    fn assert_every_case_fails(
        consumer: &str,
        run: impl Fn(&str) -> Result<String, PalamedesError>,
    ) {
        let failures = unsupported_cases()
            .iter()
            .filter_map(|case| {
                let mismatch = match run(&module(case.body)) {
                    Ok(output) => Some(format!("succeeded with {output}")),
                    Err(error) => branch_error_mismatch(case, &error),
                };
                mismatch.map(|mismatch| format!("{consumer} `{}`: {mismatch}", case.body))
            })
            .collect::<Vec<_>>();
        assert!(failures.is_empty(), "{}", failures.join("\n"));
    }

    #[test]
    fn extraction_rejects_choice_branches_that_are_not_literals() {
        assert_every_case_fails("extraction", |source| {
            extract_messages(source, FILENAME).map(|messages| {
                format!(
                    "{:?}",
                    messages
                        .iter()
                        .map(|message| &message.message)
                        .collect::<Vec<_>>()
                )
            })
        });
    }

    #[test]
    fn transform_rejects_choice_branches_that_are_not_literals() {
        assert_every_case_fails("transform", |source| {
            transform_macros(source, FILENAME, None).map(|result| result.code)
        });
    }

    #[test]
    fn key_is_a_reserved_attribute_not_a_branch() {
        for key in [
            "key={item.id}",
            "key={`row-${index}`}",
            "key={ids[index]}",
            "key={getKey(item)}",
            "key={item}",
            "key=\"static\"",
        ] {
            for (element, message) in [
                (
                    format!("<Plural {key} value={{count}} one=\"# item\" other=\"# items\" />"),
                    "{count, plural, one {# item} other {# items}}",
                ),
                (
                    format!("<Select value={{gender}} {key} male=\"he\" other=\"they\" />"),
                    "{gender, select, male {he} other {they}}",
                ),
                (
                    format!("<SelectOrdinal value={{count}} one=\"#st\" other=\"#th\" {key} />"),
                    "{count, selectordinal, one {#st} other {#th}}",
                ),
            ] {
                let body = format!("[ids, getKey].map((item, index) => {element})");
                let source = module(&body);
                let extracted = extract_messages(&source, FILENAME)
                    .unwrap_or_else(|error| panic!("extraction for `{element}` failed: {error}"));
                assert_eq!(
                    extracted
                        .iter()
                        .map(|record| record.message.as_str())
                        .collect::<Vec<_>>(),
                    [message],
                    "extraction for `{element}`"
                );

                let options = NativeTransformOptions {
                    include_source_metadata: Some(true),
                    ..NativeTransformOptions::default()
                };
                let transformed = transform_macros(&source, FILENAME, Some(options))
                    .unwrap_or_else(|error| panic!("transform for `{element}` failed: {error}"));
                assert!(
                    transformed
                        .code
                        .contains(&format!("message: \"{message}\"")),
                    "transform for `{element}` should embed {message}:\n{}",
                    transformed.code
                );
            }
        }
    }

    #[test]
    fn literal_choice_branches_keep_extracting_and_transforming() {
        for (body, message) in [
            (
                r##"plural(count, { one: ("# item"), other: `# items for ${name}` })"##,
                "{count, plural, one {# item} other {# items for {name}}}",
            ),
            (
                r##"<Plural value={count} one={"# item"} other={`# items for ${name}`} />"##,
                "{count, plural, one {# item} other {# items for {name}}}",
            ),
            (
                r##"<Plural value={count} _0="no items" one={`# item`} other="# items" />"##,
                "{count, plural, =0 {no items} one {# item} other {# items}}",
            ),
            (
                r##"<Select value={gender} male={("he")} other="they" />"##,
                "{gender, select, male {he} other {they}}",
            ),
        ] {
            let source = module(body);
            let extracted = extract_messages(&source, FILENAME)
                .unwrap_or_else(|error| panic!("extraction for `{body}` failed: {error}"));
            assert_eq!(
                extracted
                    .iter()
                    .map(|record| record.message.as_str())
                    .collect::<Vec<_>>(),
                [message],
                "extraction for `{body}`"
            );

            let options = NativeTransformOptions {
                include_source_metadata: Some(true),
                ..NativeTransformOptions::default()
            };
            let transformed = transform_macros(&source, FILENAME, Some(options))
                .unwrap_or_else(|error| panic!("transform for `{body}` failed: {error}"));
            assert!(
                transformed
                    .code
                    .contains(&format!("message: \"{message}\"")),
                "transform for `{body}` should embed {message}:\n{}",
                transformed.code
            );
        }
    }
}

#[cfg(test)]
mod unsupported_shape_tests {
    //! Macro shapes that lowering cannot read fail with a located diagnostic in
    //! extraction and the transform alike, instead of dropping branches or
    //! leaving a macro for the runtime stub (#1387).

    use crate::error::PalamedesError;
    use crate::extract::extract_messages;
    use crate::transform_macros;

    const FILENAME: &str = "view.tsx";
    const BODY_LINE: usize = 5;
    const BODY_COLUMN: usize = "  return ".len() + 1;

    fn module(body: &str) -> String {
        format!(
            "import {{ plural, select, t, plural as p, select as s, t as tr }} from \"@palamedes/core/macro\";\nimport {{ Plural, Select, Trans, Plural as P, Trans as T }} from \"@palamedes/react/macro\";\nimport React, {{ createElement }} from \"react\";\nexport function view(count: number, gender: string, rest: object, props: object, key: string, Other: unknown, localPlural: (value: string) => string) {{\n  return {body};\n}}\n"
        )
    }

    fn location(body: &str, anchor: &str) -> String {
        let column = BODY_COLUMN + body.find(anchor).expect("anchor");
        format!("{FILENAME}:{BODY_LINE}:{column}")
    }

    /// Runs both consumers and returns their errors, which must agree.
    fn errors(body: &str) -> PalamedesError {
        let source = module(body);
        let extracted = extract_messages(&source, FILENAME)
            .map(|messages| format!("{messages:?}"))
            .expect_err(&format!("extraction should reject `{body}`"));
        let transformed = transform_macros(&source, FILENAME, None)
            .map(|result| result.code)
            .expect_err(&format!("transform should reject `{body}`"));
        assert_eq!(
            extracted.to_string(),
            transformed.to_string(),
            "extraction and transform disagree on `{body}`"
        );
        transformed
    }

    fn assert_unsupported(body: &str, anchor: &str, macro_name: &str, detail: &str) {
        let expected = location(body, anchor);
        let error = errors(body);
        assert!(
            matches!(
                &error,
                PalamedesError::UnsupportedMacroSyntax {
                    macro_name: actual_macro,
                    location: actual_location,
                    detail: actual_detail,
                } if actual_macro == macro_name
                    && *actual_location == expected
                    && actual_detail.contains(detail)
            ),
            "`{body}`: expected `{macro_name}` / `{detail}` at {expected}, got: {error}"
        );
    }

    #[test]
    fn rejects_spread_and_computed_choice_options() {
        for (body, anchor, macro_name, detail) in [
            (
                r##"plural(count, { ...rest, other: "# items" })"##,
                "...rest",
                "plural",
                "spread options",
            ),
            (
                r##"select(gender, { male: "he", ...rest })"##,
                "...rest",
                "select",
                "spread options",
            ),
            (
                r##"plural(count, { [key]: "# item", other: "# items" })"##,
                "[key]",
                "plural",
                "computed option name",
            ),
            (
                r##"<Plural value={count} {...props} other="# items" />"##,
                "{...props}",
                "Plural",
                "spread attributes",
            ),
            (
                r##"<Plural {...props} />"##,
                "{...props}",
                "Plural",
                "spread attributes",
            ),
            (
                r##"<Select value={gender} male="he" other="they" {...props} />"##,
                "{...props}",
                "Select",
                "spread attributes",
            ),
        ] {
            assert_unsupported(body, anchor, macro_name, detail);
        }
    }

    #[test]
    fn computed_static_choice_keys_keep_working() {
        let source = module(r##"plural(count, { ["one"]: "# item", other: "# items" })"##);
        let extracted = extract_messages(&source, FILENAME).expect("extraction");
        assert_eq!(
            extracted[0].message,
            "{count, plural, one {# item} other {# items}}"
        );
        transform_macros(&source, FILENAME, None).expect("transform");
    }

    #[test]
    fn aliased_nested_macros_report_nested_message_macro() {
        for (body, anchor, branch) in [
            (
                r##"s(gender, { male: "he", other: p(count, { one: "#", other: "#" }) })"##,
                "p(count",
                "other",
            ),
            (r##"p(count, { one: tr`one`, other: "#" })"##, "tr`", "one"),
            (
                r##"p(count, { one: tr({ message: "one" }), other: "#" })"##,
                "tr({",
                "one",
            ),
            (
                r##"<P value={count} one={<T>one</T>} other="#" />"##,
                "<T>",
                "one",
            ),
            (
                r##"<P value={count} _0=<T>none</T> other="#" />"##,
                "<T>",
                "_0",
            ),
            (
                r##"<Plural value={count} _0={tr`none`} other="#" />"##,
                "tr`",
                "_0",
            ),
            (
                r##"<Select value={gender} male="he" other={p(count, { one: "#", other: "#" })} />"##,
                "p(count",
                "other",
            ),
        ] {
            let expected = location(body, anchor);
            let error = errors(body);
            assert!(
                matches!(
                    &error,
                    PalamedesError::NestedMessageMacro {
                        location: actual,
                        branch: Some(actual_branch),
                    } if *actual == expected && actual_branch == branch
                ),
                "`{body}`: expected NestedMessageMacro in `{branch}` at {expected}, got: {error}"
            );
        }

        let error = errors(r##"tr`You have ${p(count, { one: "# file", other: "# files" })}`"##);
        assert!(
            matches!(
                &error,
                PalamedesError::NestedMacroPlaceholder { macro_name, .. } if macro_name == "p"
            ),
            "{error}"
        );
    }

    #[test]
    fn nested_macro_detection_follows_imports_not_spellings() {
        // `localPlural` is the author's own function, not a macro import.
        assert_unsupported(
            r##"p(count, { one: localPlural("x"), other: "#" })"##,
            "localPlural",
            "plural",
            "a function call",
        );
    }

    #[test]
    fn rejects_component_macros_passed_to_create_element() {
        for (body, macro_name, function_macro) in [
            (
                r##"createElement(Plural, { value: count, one: "# item", other: "# items" })"##,
                "Plural",
                "`plural` function macro",
            ),
            (
                r##"React.createElement(Trans, null, "Hello")"##,
                "Trans",
                "`t` function macro",
            ),
            (
                r##"React.createElement(Select, { value: gender, male: "he", other: "they" })"##,
                "Select",
                "`select` function macro",
            ),
            (
                r##"createElement(P, { value: count, other: "# items" })"##,
                "Plural",
                "`plural` function macro",
            ),
        ] {
            assert_unsupported(body, body, macro_name, "createElement");
            assert_unsupported(body, body, macro_name, function_macro);
        }

        let unrelated = module(r##"[createElement(Other, null), React.createElement("p", null)]"##);
        assert!(extract_messages(&unrelated, FILENAME).is_ok());
        assert!(transform_macros(&unrelated, FILENAME, None).is_ok());
    }
}

#[cfg(test)]
mod literal_text_tests {
    //! Authored text is literal text: braces in JSX text, JSX string
    //! expressions, and template quasis render as typed instead of becoming
    //! ICU arguments (#1373). Extraction and the transform lower each message
    //! once, so the catalog `msgid` and the transform lookup key always agree.

    use ferrocat_icu::IcuNode;

    use crate::error::PalamedesError;
    use crate::extract::extract_messages;
    use crate::icu_text::{compiled_message_key, parse_runtime_icu};
    use crate::transform_macros;

    const FILENAME: &str = "view.tsx";
    const BODY_LINE: usize = 4;
    const BODY_COLUMN: usize = "  return ".len() + 1;

    fn module(body: &str) -> String {
        format!(
            "import {{ plural, t }} from \"@palamedes/core/macro\";\nimport {{ Trans }} from \"@palamedes/react/macro\";\nexport function view(count: number, name: string, x: string) {{\n  return {body};\n}}\n"
        )
    }

    /// Extracts the only message of `body` and checks that the transform
    /// derives the same compiled lookup key from its own lowering.
    fn lower(body: &str) -> String {
        let source = module(body);
        let extracted = extract_messages(&source, FILENAME)
            .unwrap_or_else(|error| panic!("extraction for `{body}` failed: {error}"));
        let [record] = extracted.as_slice() else {
            panic!("`{body}` should extract one message, got {extracted:?}");
        };
        let transformed = transform_macros(&source, FILENAME, None)
            .unwrap_or_else(|error| panic!("transform for `{body}` failed: {error}"));
        assert_eq!(
            transformed.compiled_ids,
            [compiled_message_key(
                &record.message,
                record.context.as_deref()
            )],
            "extraction and transform disagree on `{body}` ({})",
            record.message
        );
        record.message.clone()
    }

    /// Renders literal text as-is, each ICU argument as `[name]`, and tags.
    fn rendered(message: &str) -> String {
        fn render(nodes: &[IcuNode], output: &mut String) {
            for node in nodes {
                match node {
                    IcuNode::Literal(text) => output.push_str(text),
                    IcuNode::Argument { name } => output.push_str(&format!("[{name}]")),
                    IcuNode::Tag { name, children } => {
                        output.push_str(&format!("<{name}>"));
                        render(children, output);
                        output.push_str(&format!("</{name}>"));
                    }
                    other => panic!("unexpected node {other:?}"),
                }
            }
        }
        let parsed = parse_runtime_icu(message)
            .unwrap_or_else(|error| panic!("`{message}` should parse: {error}"));
        let mut output = String::new();
        render(&parsed.nodes, &mut output);
        output
    }

    #[test]
    fn literal_braces_render_as_text_with_one_lookup_key() {
        for (body, message, text) in [
            (
                r#"<Trans>Type {"{"}name{"}"} to insert, hi {name}</Trans>"#,
                "Type '{name}' to insert, hi {name}",
                "Type {name} to insert, hi [name]",
            ),
            (
                "<Trans>Type &#123;name&#125; to insert, hi {name}</Trans>",
                "Type '{name}' to insert, hi {name}",
                "Type {name} to insert, hi [name]",
            ),
            (
                "<Trans>Entity &#123;x&#125; here</Trans>",
                "Entity '{x}' here",
                "Entity {x} here",
            ),
            (
                r#"<Trans>Close with {"}"} and <b>{"{"}x{"}"}</b></Trans>"#,
                "Close with '}' and <0>'{x}'</0>",
                "Close with } and <0>{x}</0>",
            ),
            // A fragment is lowered separately; its quote merges with the one
            // before it instead of reading as an escaped apostrophe.
            (
                r#"<Trans>Use {"{"}<>{"}"}</> ok</Trans>"#,
                "Use '{}' ok",
                "Use {} ok",
            ),
            (
                "t`It's '{literal}' ok`",
                "It's '''{literal}''' ok",
                "It's '{literal}' ok",
            ),
            (
                "t`Use {x} or ${name}`",
                "Use '{x}' or {name}",
                "Use {x} or [name]",
            ),
            ("t({ message: `Use '{x}'` })", "Use '''{x}'''", "Use '{x}'"),
            // The string-literal descriptor is the raw-ICU surface: the author
            // owns the quoting, so `'{x}'` is an ICU quote.
            ("t({ message: \"Use '{x}'\" })", "Use '{x}'", "Use {x}"),
        ] {
            let lowered = lower(body);
            assert_eq!(lowered, message, "msgid for `{body}`");
            assert_eq!(rendered(&lowered), text, "rendered text for `{body}`");
        }
    }

    #[test]
    fn tag_like_author_text_uses_the_same_lookup_key_in_extract_and_transform() {
        for (body, message, text) in [
            (
                "<Trans>Use &lt;b&gt; tags</Trans>",
                "Use '<b>' tags",
                "Use <b> tags",
            ),
            (
                "t`Wrap <b>text</b>`",
                "Wrap '<b>'text'</b>'",
                "Wrap <b>text</b>",
            ),
            ("t`Check a < b`", "Check a < b", "Check a < b"),
            (
                "<Trans>&lt;b&gt;<strong>real</strong></Trans>",
                "'<b>'<0>real</0>",
                "<b><0>real</0>",
            ),
        ] {
            let lowered = lower(body);
            assert_eq!(lowered, message, "{body}");
            assert_eq!(rendered(&lowered), text, "{body}");
        }
        assert_eq!(
            lower(r##"plural(count, { one: "<name> #", other: "# <names>" })"##),
            "{count, plural, one {'<name>' #} other {# '<names>'}}",
        );
    }

    #[test]
    fn choice_template_branches_quote_braces_but_keep_the_pound() {
        let lowered = lower("plural(count, { one: `# {item}`, other: `# {items} for ${name}` })");
        assert_eq!(
            lowered,
            "{count, plural, one {# '{item}'} other {# '{items}' for {name}}}"
        );
        parse_runtime_icu(&lowered).expect("lowered choice parses");
    }

    fn assert_unrenderable(body: &str, anchor: &str, detail: &str) {
        let source = module(body);
        let column = BODY_COLUMN + body.find(anchor).expect("anchor");
        let location = format!("{FILENAME}:{BODY_LINE}:{column}");
        for (consumer, error) in [
            (
                "extraction",
                extract_messages(&source, FILENAME).map(|_| ()).err(),
            ),
            (
                "transform",
                transform_macros(&source, FILENAME, None).map(|_| ()).err(),
            ),
        ] {
            let Some(error) = error else {
                panic!("{consumer} should reject `{body}`");
            };
            assert!(
                matches!(
                    &error,
                    PalamedesError::UnsupportedMacroSyntax {
                        location: actual,
                        detail: actual_detail,
                        ..
                    } if *actual == location && actual_detail.contains(detail)
                ),
                "{consumer} `{body}`: expected `{detail}` at {location}, got: {error}"
            );
        }
    }

    #[test]
    fn rejects_lowered_messages_that_cannot_render() {
        // Choice branch string literals keep ICU syntax, so an argument the
        // macro never binds is caught before the runtime throws.
        assert_unrenderable(
            r##"plural(count, { one: "{x} item", other: "# items" })"##,
            "plural(",
            "references `{x}`, but the macro supplies no value named `x`",
        );
    }

    #[test]
    fn rejects_deeply_nested_jsx_children_without_stack_overflow() {
        let depth = super::MAX_JSX_NESTING_DEPTH + 2;
        let open = "<span>".repeat(depth);
        let close = "</span>".repeat(depth);
        let source = format!(
            "import {{ Trans }} from '@palamedes/react/macro';\nexport function View() {{ return <Trans>{open}Hello{close}</Trans>; }}\n"
        );

        let extract_err =
            extract_messages(&source, FILENAME).expect_err("deep JSX should fail extraction");
        assert!(
            matches!(extract_err, PalamedesError::NestingTooDeep { .. }),
            "expected NestingTooDeep, got: {extract_err}"
        );

        let transform_err =
            transform_macros(&source, FILENAME, None).expect_err("deep JSX should fail transform");
        assert!(
            matches!(transform_err, PalamedesError::NestingTooDeep { .. }),
            "expected NestingTooDeep, got: {transform_err}"
        );
    }
}

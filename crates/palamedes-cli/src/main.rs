//! `pmds`, the native Palamedes CLI.
//!
//! Built-in commands live here and are compiled into the binary. They are
//! reached without loading configuration or resolving plugins (ADR-015), which
//! is what guarantees that a missing or broken plugin can never affect
//! `extract`, `lint`, `audit`, `report`, `catalog`, or `version`.

#[macro_use]
mod i18n;
mod cli;
mod command;
mod commands;
mod config;
mod error;
mod plugin_protocol;
mod plugins;
mod telemetry;
mod update_check;
mod usage_settings;

use std::io::{self, Write};
use std::process::ExitCode;

fn main() -> ExitCode {
    if let Some(code) = update_check::worker_entry()
        .or_else(usage_settings::worker_entry)
        .or_else(telemetry::worker_entry)
    {
        return ExitCode::from(code);
    }
    if let Err(error) = i18n::initialize() {
        eprintln!("pmds: {error}");
        return ExitCode::from(1);
    }
    let cli = match cli::Cli::parse_localized() {
        Ok(cli) => cli,
        Err(error) => {
            if !matches!(
                error.kind(),
                clap::error::ErrorKind::DisplayHelp | clap::error::ErrorKind::DisplayVersion
            ) && i18n::language() != i18n::Language::English
            {
                eprintln!("{}", tr!("Invalid command-line arguments."));
            }
            let _ = error.print();
            return ExitCode::from(u8::try_from(error.exit_code()).unwrap_or(2));
        }
    };
    let category = cli.telemetry_category();
    // Record the parsed invocation and deliver advisories before entering a
    // long-running command. Watch rebuilds and signal termination never repeat
    // this entry point, and the command does not wait for telemetry networking.
    let observed = category
        .and_then(|category| telemetry::record(category, cli.offline(), cli.telemetry_project()));
    if let Some(notice) = category
        .filter(|_| cli.update_check_allowed())
        .and_then(|_| update_check::check(cli.telemetry_project(), observed.as_ref()))
    {
        // Advisory output must not turn a successful command into a broken-pipe
        // panic when stderr is closed by its caller.
        let _ = writeln!(io::stderr().lock(), "{notice}");
    }

    let exit_code = match cli.execute() {
        Ok(code) => {
            if code == 0 && cli.allows_usage_reminder() {
                usage_settings::offer_reminder(cli.offline(), observed.as_ref());
            }
            code
        }
        Err(error) => {
            eprintln!("{} {}", tr!("Error:"), error.localized());
            error.exit_code()
        }
    };
    ExitCode::from(exit_code)
}

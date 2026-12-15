//! Native invocation owner. No collection or project discovery before consent.

use crate::error::CliError;
use crate::update_check::{RELEASE_NETWORK_ENABLED, SERVICE_ORIGIN};
use app_tracking::cli::{CliClient, ServiceStatisticsPolicy, handle_legacy_worker};
use app_tracking::project::{Origin, RepositoryContext};
use app_tracking::telemetry::{CONSENT_REVISION, Client, Control, Policy};
use clap::{Args, Subcommand};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

const DISCLOSURE: &str = include_str!("../telemetry-notice.txt");

/// Status observed during invocation recording so update checks and opt-in
/// reminders can reuse it without reopening state files.
pub struct InvocationObservation {
    pub service_statistics: ServiceStatisticsPolicy,
    pub reporting_undecided: bool,
    pub legacy_blocks_reminder: bool,
}

/// Handle the shared worker before locale setup, CLI parsing, project lookup,
/// update checks, or command counting. Worker failures never print user output.
pub fn worker_entry() -> Option<u8> {
    handle_legacy_worker(std::env::args_os().skip(1), || {
        let reporting = crate::usage_settings::configured(false)
            .map_err(|_| app_tracking::client::Error::Configuration)?;
        let (legacy, _) = configured(false).ok_or(app_tracking::client::Error::Configuration)?;
        Ok((reporting, legacy))
    })
    .map(|result| u8::from(result.is_err()))
}

#[derive(Debug, Args)]
pub struct Options {
    #[command(subcommand)]
    command: Operation,
}

#[derive(Debug, Subcommand)]
enum Operation {
    #[command(about = tr!("Unified reporting with system context; requires a new explicit grant."))]
    Usage(crate::usage_settings::UsageOptions),
    #[command(about = tr!("Separate permission for 24-month monthly summaries."))]
    History(crate::usage_settings::AdditionalOptions),
    #[command(about = tr!("Separate permission to contribute to public monthly totals."))]
    Publication(crate::usage_settings::PublicationOptions),
    #[command(about = tr!("Separate permission for future cross-tool profile links."))]
    Profile(crate::usage_settings::ProfileOptions),
    #[command(about = tr!("Read the usage reporting notice and optionally enable it."))]
    Enable {
        #[arg(
            long,
            value_parser = [CONSENT_REVISION],
            help = tr!("Affirm consent to the displayed telemetry-v1 notice.")
        )]
        accept: Option<String>,
    },
    #[command(about = tr!("Inspect the effective usage reporting policy without sending data."))]
    Status,
    #[command(about = tr!("Preview queued reports without sending data."))]
    Preview,
    #[command(about = tr!("Turn off usage reporting and update statistics."))]
    Disable,
    #[command(about = tr!("Decline usage reporting."))]
    Decline,
    #[command(about = tr!("Request deletion of retained usage reports."))]
    Delete,
    #[command(about = tr!("Try sending one pending operation."))]
    Flush,
    #[command(about = tr!("Delete the previous identity before a separate new consent decision."))]
    Reset,
    #[command(about = tr!("Forget local authority without confirming remote deletion."))]
    Forget {
        #[arg(long, required = true)]
        acknowledge_unverified_deletion: bool,
    },
}

pub(crate) fn env(name: &str) -> Option<String> {
    std::env::var_os(name).map(|s| s.into_string().unwrap_or_else(|_| "invalid".into()))
}

fn path_env(name: &str) -> Option<PathBuf> {
    std::env::var_os(name)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
}

pub(crate) fn cache_root() -> Option<PathBuf> {
    let root = if cfg!(target_os = "windows") {
        path_env("LOCALAPPDATA")?
    } else if cfg!(target_os = "macos") {
        path_env("HOME")?.join("Library/Caches")
    } else {
        path_env("XDG_CACHE_HOME").or_else(|| path_env("HOME").map(|p| p.join(".cache")))?
    };
    Some(root.join("palamedes"))
}

pub(crate) fn state_root(ci: bool) -> Option<PathBuf> {
    if let Some(root) = path_env("APP_TRACKING_STATE_DIR") {
        return root.is_absolute().then_some(root);
    }
    if ci { None } else { personal_state_root() }
}

pub(crate) fn personal_state_root() -> Option<PathBuf> {
    let root = if cfg!(target_os = "windows") {
        path_env("LOCALAPPDATA")?
    } else if cfg!(target_os = "macos") {
        path_env("HOME")?.join("Library/Application Support")
    } else {
        path_env("XDG_STATE_HOME").or_else(|| path_env("HOME").map(|p| p.join(".local/state")))?
    };
    root.is_absolute()
        .then(|| root.join("palamedes/app-tracking"))
}

pub(crate) fn ci() -> bool {
    [
        "CI",
        "GITHUB_ACTIONS",
        "GITLAB_CI",
        "BUILDKITE",
        "CIRCLECI",
        "JENKINS_URL",
        "TF_BUILD",
    ]
    .iter()
    .any(|name| {
        env(name).is_some_and(|v| !matches!(v.to_ascii_lowercase().as_str(), "" | "0" | "false"))
    })
}

fn configured(offline: bool) -> Option<(Client, Policy)> {
    let ci = ci();
    let root = state_root(ci)?;
    let policy = policy(offline);
    Some((Client::new(SERVICE_ORIGIN, root, "palamedes").ok()?, policy))
}

pub(crate) fn policy(offline: bool) -> Policy {
    let ci = ci();
    Policy {
        do_not_track: env("DO_NOT_TRACK").as_deref() == Some("1"),
        host_disabled: env("PALAMEDES_TELEMETRY").is_some_and(|s| s != "on"),
        telemetry: env("APP_TRACKING_TELEMETRY"),
        environment_consent: env("APP_TRACKING_CONSENT"),
        ci,
        ci_revision: env("APP_TRACKING_CI"),
        isolated_ci_state: ci && path_env("APP_TRACKING_STATE_DIR").is_some(),
        offline: offline
            || !RELEASE_NETWORK_ENABLED
            || env("PALAMEDES_OFFLINE").as_deref() == Some("1"),
    }
}

fn error(message: impl ToString) -> CliError {
    CliError::Telemetry {
        message: message.to_string(),
    }
}
fn output(text: &str) -> Result<(), CliError> {
    io::stdout()
        .lock()
        .write_all(text.as_bytes())
        .map_err(|_| error("Could not write telemetry output."))
}

pub fn execute(options: &Options, offline: bool) -> Result<u8, CliError> {
    match &options.command {
        Operation::Usage(options) => return crate::usage_settings::usage(options, offline),
        Operation::History(options) => return crate::usage_settings::history(options, offline),
        Operation::Publication(options) => {
            return crate::usage_settings::publication(options, offline);
        }
        Operation::Profile(options) => return crate::usage_settings::profile(options, offline),
        _ => {}
    }

    if let Operation::Enable { accept } = &options.command {
        output(DISCLOSURE)?;
        if accept.is_none() {
            return Ok(0);
        }
    }
    let (client, policy) = configured(offline).ok_or_else(|| error("A private state directory is required; CI needs an absolute, isolated APP_TRACKING_STATE_DIR."))?;
    match &options.command {
        Operation::Preview => output(&(client.preview(&policy).map_err(error)? + "\n"))?,
        operation => {
            if matches!(operation, Operation::Disable) {
                crate::usage_settings::set_reporting_disabled(offline, true)?;
            }
            if matches!(
                operation,
                Operation::Disable
                    | Operation::Decline
                    | Operation::Enable { .. }
                    | Operation::Delete
                    | Operation::Reset
            ) {
                crate::usage_settings::stop(
                    offline,
                    matches!(operation, Operation::Delete | Operation::Reset),
                )?;
            }
            let control = match operation {
                Operation::Enable { .. } => Some(Control::Enable),
                Operation::Disable => Some(Control::Withdraw),
                Operation::Decline => Some(Control::Decline),
                Operation::Delete => Some(Control::Delete),
                Operation::Reset => Some(Control::Reset),
                Operation::Forget { .. } => Some(Control::ForgetUnverified),
                Operation::Status
                | Operation::Flush
                | Operation::Preview
                | Operation::Usage(_)
                | Operation::History(_)
                | Operation::Profile(_)
                | Operation::Publication(_) => None,
            };
            if let Some(control) = control {
                client.control(control, &policy).map_err(error)?;
            }
            if matches!(operation, Operation::Enable { .. }) {
                crate::usage_settings::set_reporting_disabled(offline, false)?;
            }
            if matches!(
                operation,
                Operation::Delete | Operation::Reset | Operation::Flush
            ) {
                client
                    .run_in_background(
                        &policy,
                        None,
                        unknown_context,
                        matches!(operation, Operation::Flush),
                    )
                    .map_err(error)?;
            }
            let mut status = serde_json::to_value(client.status(&policy).map_err(error)?)?;
            status["unified"] = crate::usage_settings::snapshot(offline)?;
            status["service_statistics_allowed"] =
                crate::usage_settings::service_statistics_allowed().into();
            status["repository_device_statistics_allowed"] =
                crate::usage_settings::repository_device_statistics_allowed().into();
            output(&(serde_json::to_string_pretty(&status)? + "\n"))?;
        }
    }
    Ok(0)
}

pub fn record(
    category: &'static str,
    offline: bool,
    project: Option<Option<&Path>>,
) -> Option<InvocationObservation> {
    let mut reporting = crate::usage_settings::configured(offline).ok()?;
    if let Some(dir) = project.and_then(project_directory) {
        reporting = reporting.with_project_directory(dir);
    }
    let mut cli = CliClient::new(reporting);
    if let Some((legacy, _)) = configured(offline) {
        cli = cli.with_legacy_stream(legacy);
    }
    // Advisory failures never change command output or exit status. Project
    // discovery runs lazily inside app-tracking only after effective consent.
    let recorded = cli.record_invocation(
        "cli.invocation",
        [("command".into(), category.into())].into(),
    );
    let _ = cli.complete();
    if recorded.is_err() {
        return None;
    }
    let host_telemetry_disabled = env("PALAMEDES_TELEMETRY").is_some_and(|s| s != "on");
    let host_service_metrics_disabled = env("PALAMEDES_SERVICE_METRICS").is_some_and(|s| s != "on");
    let service_statistics =
        cli.service_statistics_policy(host_telemetry_disabled, host_service_metrics_disabled);
    let reporting_undecided = cli.observed_status().is_some_and(|status| {
        status.decision == app_tracking::client::OptInDecision::Undecided
            && !status.disabled
            && !status.deletion_pending
            && !status.collect_opt_in
    });
    let legacy_blocks_reminder = cli
        .observed_legacy_blocks_repository_device()
        .unwrap_or(false);
    Some(InvocationObservation {
        service_statistics,
        reporting_undecided,
        legacy_blocks_reminder,
    })
}

pub(crate) fn unknown_context() -> RepositoryContext {
    RepositoryContext {
        origin: Origin::Unavailable,
        package_json: None,
    }
}

fn project_directory(explicit_config: Option<&Path>) -> Option<PathBuf> {
    match explicit_config {
        Some(config) => Some(config.canonicalize().ok()?.parent()?.to_owned()),
        None => std::env::current_dir().ok(),
    }
}

pub(crate) fn version_request_origin(explicit_config: Option<&Path>) -> Origin {
    project_directory(explicit_config).map_or(Origin::Unavailable, |cwd| {
        app_tracking::project::git_origin_from_dir(&cwd)
    })
}

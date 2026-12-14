//! Advisory version delivery, independent of opt-in usage reporting.
use app_tracking::{Mode, Tool, Update, UpdateClient, project::Origin};
use std::io::IsTerminal;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const WORKER_ARG: &str = "--palamedes-update-worker-v1";
pub(crate) const SERVICE_ORIGIN: &str = "https://sebastian-app-tracking.b-cdn.net";
/// Source builds stay offline unless the owned endpoint passed build validation.
pub(crate) const RELEASE_NETWORK_ENABLED: bool = cfg!(palamedes_update_endpoint);

pub fn worker_entry() -> Option<u8> {
    let mut args = std::env::args_os().skip(1);
    if args.next()? != WORKER_ARG {
        return None;
    }
    let repository = match args.next() {
        None => None,
        Some(marker) if marker == "--repository" => Some(args.next().map(PathBuf::from)),
        Some(_) => return Some(1),
    };
    if args.next().is_some() {
        return Some(1);
    }
    if super::telemetry::ci() && updates_allowed() {
        let _ = check_release(true, repository.as_ref().map(|path| path.as_deref()), None);
    }
    Some(0)
}

pub fn check(
    repository: Option<Option<&Path>>,
    observed: Option<&super::telemetry::InvocationObservation>,
) -> Option<String> {
    if !updates_allowed() {
        return None;
    }
    let ci = super::telemetry::ci();
    if ci {
        start_ci_worker(repository);
        return None;
    }
    if !std::io::stderr().is_terminal()
        && super::telemetry::env("PALAMEDES_UPDATE_CHECK").as_deref() != Some("1")
    {
        return None;
    }
    let update = check_release(false, repository, observed)?;
    Some(tr!(
        "pmds: Palamedes {latest} is available (installed {installed}). Update with your original package manager; for npm, run: npm install @palamedes/cli@latest",
        latest = update.latest_version,
        installed = env!("CARGO_PKG_VERSION")
    ))
}

fn updates_allowed() -> bool {
    RELEASE_NETWORK_ENABLED
        && super::telemetry::env("DO_NOT_TRACK").as_deref() != Some("1")
        && super::telemetry::env("PALAMEDES_UPDATE_CHECK").as_deref() != Some("0")
        && super::telemetry::env("PALAMEDES_OFFLINE").as_deref() != Some("1")
}

fn check_release(
    ci: bool,
    repository: Option<Option<&Path>>,
    observed: Option<&super::telemetry::InvocationObservation>,
) -> Option<Update> {
    let root = super::telemetry::cache_root()?;
    // A silent CI check must not consume the notice stored for local users.
    let directory = if ci {
        "app-tracking-updates-ci"
    } else {
        "app-tracking-updates"
    };
    let tool = Tool::new("palamedes", env!("CARGO_PKG_VERSION"), "github", "stable").ok()?;
    let service_metrics = observed
        .map_or_else(super::usage_settings::service_statistics_allowed, |o| {
            o.service_statistics.service_statistics_allowed()
        });
    let allow_repo_device =
        observed.map(|o| o.service_statistics.repository_device_statistics_allowed());
    UpdateClient::new(SERVICE_ORIGIN, root.join(directory), tool)
        .ok()?
        .with_service_metrics(service_metrics)
        .check_with_repository_origin(Mode::Enabled, || {
            repository
                .filter(|_| {
                    allow_repo_device
                        .unwrap_or_else(super::usage_settings::repository_device_statistics_allowed)
                })
                .map_or(
                    Origin::Unavailable,
                    super::telemetry::version_request_origin,
                )
        })
        .ok()?
}

fn start_ci_worker(repository: Option<Option<&Path>>) {
    let Ok(executable) = std::env::current_exe() else {
        return;
    };
    let mut command = Command::new(executable);
    command
        .arg(WORKER_ARG)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if let Some(config) = repository {
        command.arg("--repository").args(config);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    if let Ok(mut child) = command.spawn() {
        // Reap while the CLI is still running. Neither this thread nor the CI
        // worker is joined during command shutdown. Preserve runner cleanup.
        let _ = std::thread::Builder::new().spawn(move || {
            let _ = child.wait();
        });
    }
}

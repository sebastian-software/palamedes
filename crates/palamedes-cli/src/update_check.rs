//! Advisory version delivery, independent of opt-in usage reporting.
use app_tracking::{Mode, Tool, Update, UpdateClient};
use std::io::IsTerminal;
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
    if args.next().is_some() {
        return Some(1);
    }
    if super::telemetry::ci() && updates_allowed(false) {
        let _ = check_release(true);
    }
    Some(0)
}

pub fn check(offline: bool) -> Option<String> {
    if !updates_allowed(offline) {
        return None;
    }
    let ci = super::telemetry::ci();
    if ci {
        start_ci_worker();
        return None;
    }
    if !std::io::stderr().is_terminal()
        && super::telemetry::env("PALAMEDES_UPDATE_CHECK").as_deref() != Some("1")
    {
        return None;
    }
    let update = check_release(false)?;
    Some(tr!(
        "pmds: Palamedes {latest} is available (installed {installed}). Update with your original package manager; for npm, run: npm install @palamedes/cli@latest",
        latest = update.latest_version,
        installed = env!("CARGO_PKG_VERSION")
    ))
}

fn updates_allowed(offline: bool) -> bool {
    RELEASE_NETWORK_ENABLED
        && !offline
        && super::telemetry::env("DO_NOT_TRACK").as_deref() != Some("1")
        && super::telemetry::env("PALAMEDES_UPDATE_CHECK").as_deref() != Some("0")
        && super::telemetry::env("PALAMEDES_OFFLINE").as_deref() != Some("1")
}

fn check_release(ci: bool) -> Option<Update> {
    let root = super::telemetry::cache_root()?;
    // A silent CI check must not consume the notice stored for local users.
    let directory = if ci {
        "app-tracking-updates-ci"
    } else {
        "app-tracking-updates"
    };
    let tool = Tool::new("palamedes", env!("CARGO_PKG_VERSION"), "github", "stable").ok()?;
    let service_metrics =
        super::telemetry::env("PALAMEDES_SERVICE_METRICS").is_none_or(|setting| setting == "on");
    UpdateClient::new(SERVICE_ORIGIN, root.join(directory), tool)
        .ok()?
        .with_service_metrics(service_metrics)
        .check(Mode::Enabled)
        .ok()?
}

fn start_ci_worker() {
    let Ok(executable) = std::env::current_exe() else {
        return;
    };
    let mut command = Command::new(executable);
    command
        .arg(WORKER_ARG)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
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

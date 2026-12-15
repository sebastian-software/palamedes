export function Close() {
  return (
    <>
      <section className="close" aria-labelledby="close-title">
        <div className="close__inner">
          <div className="close__head">
            <span className="rail" aria-hidden="true">
              <i />
            </span>
            <h2 id="close-title">
              Write one sentence.
              <br />
              <em>Watch it speak German.</em>
            </h2>
            <p className="close__pair" aria-hidden="true">
              <span>Your trip starts tomorrow.</span>
              <svg viewBox="0 0 120 20" preserveAspectRatio="none">
                <path
                  d="M2 11C30 4 60 16 92 9l20 1m-9-7 9 7-10 6"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <span lang="de">Deine Reise beginnt morgen.</span>
            </p>
          </div>
          <div className="close__act">
            <p className="actions">
              <a className="btn" href="/frameworks">
                Find your starting point
              </a>{" "}
              <a
                className="btn btn--quiet btn--on-green"
                href="https://github.com/sebastian-software/palamedes"
              >
                Browse the source
              </a>
            </p>
            <p className="close__stuck">
              {"Stuck halfway? "}
              <a className="sign" href="/docs/troubleshooting">
                Troubleshooting, with the exact error messages
              </a>
            </p>
          </div>
          <nav className="starts" aria-label="Starting points">
            <p className="starts__head">Or begin where your code already is</p>
            <ul>
              <li>
                <a className="sign" href="/frameworks">
                  A frontend or full-stack framework
                </a>
              </li>
              <li>
                <a className="sign" href="/docs/backend-servers">
                  A backend service or a Node command-line tool
                </a>
              </li>
              <li>
                <a className="sign" href="/docs/mdx">
                  MDX documentation
                </a>
              </li>
              <li>
                <a className="sign" href="/docs/rust-applications">
                  A Rust application
                </a>{" "}
                <span className="preview">Preview</span>
              </li>
              <li>
                <a className="sign" href="/docs/first-working-translation">
                  From nothing: your first working translation
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </section>
    </>
  );
}

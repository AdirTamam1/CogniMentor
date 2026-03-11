const { spawnSync } = require("child_process");

const PACKAGES = ["ggplot2", "dplyr"];

const run = (command, args) =>
  spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });

const rVersion = run("Rscript", ["--version"]);
if (rVersion.error || rVersion.status !== 0) {
  console.warn("[R setup] Rscript לא זמין במחשב. מדלג על התקנת חבילות R אוטומטית.");
  process.exit(0);
}

const installExpr = `
required <- c(${PACKAGES.map((pkg) => `"${pkg}"`).join(", ")})
missing <- required[!vapply(required, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing) > 0) {
  install.packages(missing, repos = "https://cloud.r-project.org")
}
`;

const installResult = run("Rscript", ["-e", installExpr]);
if (installResult.error || installResult.status !== 0) {
  console.warn("[R setup] התקנה אוטומטית של חבילות R נכשלה. ניתן להתקין ידנית לפי README.");
  process.exit(0);
}

console.log("[R setup] ggplot2 + dplyr מוכנות.");
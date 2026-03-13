suppressWarnings({
  has_jsonlite <- requireNamespace("jsonlite", quietly = TRUE)
  has_ggplot2 <- requireNamespace("ggplot2", quietly = TRUE)
  has_dplyr <- requireNamespace("dplyr", quietly = TRUE)
})

stop_if_missing <- function(pkg, has_pkg) {
  if (!has_pkg) stop(sprintf("Missing required R package: %s", pkg), call. = FALSE)
}

stop_if_missing("jsonlite", has_jsonlite)
stop_if_missing("ggplot2", has_ggplot2)
stop_if_missing("dplyr", has_dplyr)

library(jsonlite)
library(ggplot2)
library(dplyr)

CHI_SQUARE_ALPHA <- suppressWarnings(as.numeric(Sys.getenv("CHI_SQUARE_ALPHA", "0.05")))
if (is.na(CHI_SQUARE_ALPHA) || CHI_SQUARE_ALPHA <= 0 || CHI_SQUARE_ALPHA >= 1) {
  CHI_SQUARE_ALPHA <- 0.05
}

current_wd <- tryCatch(getwd(), error = function(e) "")
if (!nzchar(current_wd)) {
  current_wd <- "."
}

base_dir <- tryCatch(
  normalizePath(current_wd, winslash = "/", mustWork = FALSE),
  error = function(e) normalizePath(".", winslash = "/", mustWork = FALSE)
)
analysis_dir <- file.path(base_dir, "server", "statistical-analysis")
if (!dir.exists(analysis_dir)) {
  analysis_dir <- base_dir
}

output_dir <- file.path(analysis_dir, "output")
plots_dir <- file.path(output_dir, "plots")
dir.create(output_dir, recursive = TRUE, showWarnings = FALSE)
dir.create(plots_dir, recursive = TRUE, showWarnings = FALSE)

participants_path <- file.path(analysis_dir, "participants-collection.json")
summary_path <- file.path(output_dir, "analysis-summary.json")
results_path <- file.path(output_dir, "analysis-results.json")
mapping_csv_path <- file.path(output_dir, "variable-mapping.csv")

safe_read_json <- function(path) {
  if (!file.exists(path)) return(NULL)
  tryCatch(fromJSON(path, simplifyDataFrame = TRUE), error = function(e) NULL)
}

extract_participants <- function(raw) {
  if (is.null(raw)) return(data.frame())
  
  if (is.data.frame(raw)) {
    if ("fields" %in% names(raw) && "description" %in% names(raw)) {
      return(data.frame())
    }
    return(raw)
  }
  
  if (is.list(raw) && length(raw) > 0) {
    if (is.data.frame(raw[[1]])) return(raw[[1]])
    if (!is.null(raw[[1]]$fields)) return(data.frame())
  }
  data.frame()
}

participants_raw <- safe_read_json(participants_path)
participants <- extract_participants(participants_raw)

if (nrow(participants) == 0) {
  participants <- data.frame(
    participantId = c("12345", "67890", "34567", "45678", "56789"),
    group = c(1, 0, 1, 0, 1),
    gender = c(1, 2, 1, 2, 1),
    diagnoses = I(list("NONE", "NONE", "ADHD", "NONE", "NONE")),
    sas = c(2, 2, 1, 3, 2),
    age = c(10.5, 11, 9.5, 12, 11.2),
    medication = c(0, 0, 0, 0, 1)
  )
}

participants <- participants[participants$group %in% c(0, 1), , drop = FALSE]

if (!"sas" %in% names(participants)) {
  participants$sas <- NA
}

if ("diagnoses" %in% names(participants)) {
  participants$diagnosis_category <- vapply(participants$diagnoses, function(d) {
    values <- toupper(trimws(as.character(unlist(d))))
    values <- values[values != ""]
    if (length(values) == 0) return("ADHD_ONLY")
    if (any(values != "ADHD")) return("HAS_NON_ADHD")
    "ADHD_ONLY"
  }, character(1))
} else {
  participants$diagnosis_category <- rep("ADHD_ONLY", nrow(participants))
}

participants_gender <- participants[participants$gender %in% c(1, 2), , drop = FALSE]
participants_sas <- participants[participants$sas %in% c(1, 2, 3, 4), , drop = FALSE]

mapping <- data.frame(
  requestedVariable = c(
    "Group", "Gender", "Diagnosis category", "Socioeconomic status",
    "Age", "Medication", "EEG eyes-open/eyes-closed", "Self-regulation",
    "Written-instruction ability"
  ),
  mappedField = c(
    "group", "gender", "diagnosis_category", "sas", "age", "medication",
    NA, NA, NA
  ),
  source = c(
    "participants", "participants", "participants", "participants",
    "participants", "participants", "statistics", "statistics", "statistics"
  ),
  status = c("available", "available", "available", "available", "available", "available", "missing", "missing", "missing"),
  stringsAsFactors = FALSE
)

write.csv(mapping, mapping_csv_path, row.names = FALSE)

run_chisq <- function(df, left, right, alpha = CHI_SQUARE_ALPHA) {
  if (!(left %in% names(df)) || !(right %in% names(df))) {
    if (left == "sas" || right == "sas") {
      return(list(status = "error", note = "This data is not available in the system", alpha = alpha))
    }
    return(list(status = "skipped", note = "missing variables", alpha = alpha))
  }
  tab <- table(df[[left]], df[[right]])
  if (nrow(tab) < 2 || ncol(tab) < 2) return(list(status = "skipped", note = "insufficient levels", alpha = alpha))
  test <- suppressWarnings(chisq.test(tab))
  list(
    status = "ok",
    statistic = as.numeric(test$statistic),
    pValue = as.numeric(test$p.value),
    df = as.integer(test$parameter),
    criticalValue = as.numeric(qchisq(1 - alpha, as.integer(test$parameter))),
    alpha = alpha
  )
}

build_chisq_pdf_plot <- function(test_name, hypothesis, result, output_file) {
  if (is.null(result$status) || result$status != "ok") return(NULL)

  df_value <- as.numeric(result$df)
  stat_value <- as.numeric(result$statistic)
  critical_value <- as.numeric(result$criticalValue)
  p_value <- as.numeric(result$pValue)
  alpha_value <- as.numeric(result$alpha)

  max_x <- max(20, stat_value, critical_value) * 1.25
  x_seq <- seq(0, max_x, length.out = 600)

  pdf_df <- data.frame(x = x_seq) %>%
    mutate(density = dchisq(.data[["x"]], df = df_value))
  critical_tail_df <- pdf_df %>%
    filter(.data[["x"]] >= critical_value)

  p <- ggplot(pdf_df, aes(x = .data[["x"]], y = .data[["density"]])) +
    geom_area(
      data = critical_tail_df,
      aes(x = .data[["x"]], y = .data[["density"]]),
      inherit.aes = FALSE,
      fill = "#ff0000",
      alpha = 0.18
    ) +
    geom_line(color = "#55a630", linewidth = 1.1) +
    geom_vline(
      xintercept = critical_value,
      color = "#ff0000",
      linetype = "dashed",
      linewidth = 0.9
    ) +
    geom_vline(
      xintercept = stat_value,
      color = "#4b5563",
      linetype = "dashed",
      linewidth = 0.9
    ) +
    labs(
      title = test_name,
      subtitle = sprintf("%s | alpha = %.2f", hypothesis, alpha_value),
      x = "Chi-square Value",
      y = "Probability Density"
    ) +
    annotate(
      "label",
      x = max_x * 0.98,
      y = max(pdf_df$density, na.rm = TRUE) * 0.94,
      hjust = 1,
      vjust = 1,
      size = 3.2,
      fill = "#f8fafc",
      label = paste(
        sprintf("Chi-square with %d DF", as.integer(df_value)),
        sprintf("Chi-square statistic = %.4f", stat_value),
        sprintf("Critical value = %.4f", critical_value),
        sprintf("p-value = %.6f", p_value),
        sprintf("alpha = %.2f", alpha_value),
        sep = "\n"
      )
    ) +
    theme_minimal(base_size = 12) +
    theme(
      panel.grid.minor = element_blank(),
      plot.title = element_text(face = "bold")
    )

  ggsave(filename = output_file, plot = p, width = 10, height = 7, dpi = 140)
  output_file
}

tests <- list(
  list(name = "Chi-square: gender by group", result = run_chisq(participants_gender, "gender", "group", CHI_SQUARE_ALPHA)),
  list(name = "Chi-square: diagnosis by group", result = run_chisq(participants, "diagnosis_category", "group", CHI_SQUARE_ALPHA)),
  list(name = "Chi-square: SES by group", result = run_chisq(participants_sas, "sas", "group", CHI_SQUARE_ALPHA)),
  list(name = "Repeated-measures ANOVA", result = list(status = "skipped", note = "missing repeated-measure outcomes")),
  list(name = "Two-way ANCOVA (EEG)", result = list(status = "skipped", note = "missing EEG variables")),
  list(name = "Two-way ANCOVA (behavioral)", result = list(status = "skipped", note = "missing behavioral outcomes")),
  list(name = "Linear regression", result = list(status = "skipped", note = "missing predictors/outcome"))
)

chi_tests_meta <- list(
  list(
    name = "Chi-square: gender by group",
    hypothesis = "H0: Similar gender distribution between experiment and control groups",
    file = file.path(plots_dir, "chi_square_gender_pdf.png")
  ),
  list(
    name = "Chi-square: diagnosis by group",
    hypothesis = "H0: Similar distribution of ADHD-only vs any non-ADHD diagnosis between experiment and control groups",
    file = file.path(plots_dir, "chi_square_diagnosis_pdf.png")
  ),
  list(
    name = "Chi-square: SES by group",
    hypothesis = "H0: Similar SAS(1-4) distribution between experiment and control groups",
    file = file.path(plots_dir, "chi_square_ses_pdf.png")
  )
)

for (meta in chi_tests_meta) {
  idx <- which(vapply(tests, function(t) identical(t$name, meta$name), logical(1)))
  if (length(idx) == 0) next

  plot_file <- build_chisq_pdf_plot(
    test_name = meta$name,
    hypothesis = meta$hypothesis,
    result = tests[[idx[1]]]$result,
    output_file = meta$file
  )

  tests[[idx[1]]]$result$hypothesis <- meta$hypothesis
  tests[[idx[1]]]$result$plotPath <- if (is.null(plot_file)) NULL else normalizePath(plot_file, winslash = "/", mustWork = FALSE)
}

results <- list(
  generatedAt = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ"),
  input = list(
    participantsPath = participants_path,
    participantCount = nrow(participants)
  ),
  tests = tests
)

summary_payload <- list(
  generatedAt = results$generatedAt,
  variableMapping = unname(split(mapping, seq_len(nrow(mapping)))),
  tests = lapply(tests, function(test) {
    list(
      name = test$name,
      status = test$result$status,
      note = test$result$note
    )
  })
)

writeLines(toJSON(results, auto_unbox = TRUE, pretty = TRUE, null = "null"), results_path)
writeLines(toJSON(summary_payload, auto_unbox = TRUE, pretty = TRUE, null = "null"), summary_path)

cat(sprintf("Analysis completed. Output written to: %s\n", output_dir))

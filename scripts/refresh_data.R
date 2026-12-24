# Refreshes src/data/pies.json and src/data/meetups.json from the pie database.
# Run from the repo folder:  Rscript scripts/refresh_data.R
#
# Set the sheet's id once, in ~/.Renviron, so it stays out of this public repo:
#   PIE_DB_ID=the-long-id-from-the-sheet-address
#
# Only the columns named below are ever kept. Notes, Location, Start Time,
# End Time and the Members tab are never written to a file.

library(jsonlite)

slug <- function(x) {
  x <- gsub("&", "and", gsub("['\u2019]", "", tolower(x)))
  gsub("^-+|-+$", "", gsub("[^a-z0-9]+", "-", x))
}

# Dates come through as text such as 8/24/24, or already as dates
as_day <- function(x) {
  if (inherits(x, c("Date", "POSIXt"))) return(format(x, "%Y-%m-%d"))
  format(as.Date(as.character(x), "%m/%d/%y"), "%Y-%m-%d")
}
is_yes <- function(x) toupper(as.character(x)) %in% "TRUE"

make_pies <- function(sheet) {
  names(sheet) <- gsub("[[:space:]]+", "", names(sheet)) # "Gluten-\nFree" becomes "Gluten-Free"
  need <- c("Mtg", "Member", "Pie", "DIYCrust", "Gluten-Free")
  missing <- setdiff(need, names(sheet))
  if (length(missing)) stop("The Pies tab is missing: ", paste(missing, collapse = ", "))
  sheet <- sheet[!is.na(sheet$Pie) & nzchar(sheet$Pie), need]
  number <- as.integer(sheet$Mtg)
  first <- sub(" .*", "", sheet$Member)
  data.frame(
    id = sprintf("%02d-%s-%s", number, slug(first), slug(sheet$Pie)),
    meetup = number,
    baker = sheet$Member,
    pie = sheet$Pie,
    homemadeCrust = is_yes(sheet$DIYCrust),
    glutenFree = is_yes(sheet$`Gluten-Free`)
  )
}

make_meetups <- function(sheet) {
  missing <- setdiff(c("Meeting", "Date"), names(sheet))
  if (length(missing)) stop("The Meetings tab is missing: ", paste(missing, collapse = ", "))
  out <- data.frame(number = suppressWarnings(as.integer(sheet$Meeting)), date = as_day(sheet$Date))
  out[!is.na(out$number) & !is.na(out$date), ]
}

save_json <- function(x, file) writeLines(toJSON(x, pretty = TRUE, auto_unbox = TRUE), file, useBytes = TRUE)

report <- function(pies, meetups) {
  results <- names(fromJSON("src/data/results.json", simplifyVector = FALSE))
  text <- names(fromJSON("src/content/pies.json", simplifyVector = FALSE))
  photos <- sub("\\.jpg$", "", list.files("src/assets/pies"))
  bakers <- fromJSON("src/content/bakers.json")$name
  show <- function(title, x) if (length(x)) cat("\n", title, "\n", paste0("  ", x, "\n"), sep = "")
  cat(nrow(pies), "pies and", nrow(meetups), "meetups saved.\n")
  show("Needs a description (src/content/pies.json):", setdiff(pies$id, text))
  show("Needs a placing (src/data/results.json):", setdiff(pies$id[pies$meetup > 1], results))
  show("New bakers to add (src/content/bakers.json):", setdiff(pies$baker, bakers))
  show("Meetups to name (src/content/meetups.json):", setdiff(meetups$number, fromJSON("src/content/meetups.json")$number))
  show("Pies that were renamed or removed in the sheet:", setdiff(text, pies$id))
  cat("\n", length(setdiff(pies$id, photos)), " pies have no photo yet.\n", sep = "")
}

main <- function() {
  db <- Sys.getenv("PIE_DB_ID")
  if (!nzchar(db)) stop("Set PIE_DB_ID in ~/.Renviron first. See the top of this script.")
  read_tab <- function(tab) as.data.frame(googlesheets4::read_sheet(db, sheet = tab, col_types = "c", .name_repair = "minimal"))
  pies <- make_pies(read_tab("Pies"))
  meetups <- make_meetups(read_tab("Meetings"))
  if (anyDuplicated(pies$id)) stop("Two pies would share an id: ", pies$id[anyDuplicated(pies$id)])
  save_json(pies, "src/data/pies.json")
  save_json(meetups, "src/data/meetups.json")
  report(pies, meetups)
}

if (sys.nframe() == 0) main()

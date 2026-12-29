# Refreshes src/data/pies.json, src/data/meetups.json, src/data/results.json and
# src/data/rounds.json from the pie database and the voting record.
# Run from the repo folder:  Rscript scripts/refresh_data.R
#
# Set the ids of both sheets once, in ~/.Renviron, so they stay out of this public repo:
#   PIE_DB_ID=the-long-id-from-the-pie-database-address
#   PIE_VOTES_ID=the-long-id-from-the-voting-record-address
#
# Only the columns named below are ever kept. Notes, Location, Start Time,
# End Time and the Members tab are never written to a file. Votes are anonymous,
# so ballots are only counted here. Only totals are written to a file, never a ballot.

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

# Matches a ballot heading to a pie, since they can differ a little:
# "Beef & Ale" is "Beef & Ale Hand Pies", "Pecan" could be spelled "Pecann"
match_pie <- function(heading, pies) {
  norm <- function(x) gsub("[^a-z0-9]", "", tolower(x))
  h <- norm(heading)
  p <- norm(pies$pie)
  hit <- which(p == h)
  if (length(hit) != 1) hit <- which(startsWith(p, h) | startsWith(h, p))
  if (length(hit) != 1) {
    d <- utils::adist(h, p)[1, ]
    hit <- if (min(d) <= 3 && sum(d == min(d)) == 1) which.min(d) else integer()
  }
  if (length(hit) != 1) stop("No single pie matches the ballot heading: ", heading)
  pies$id[hit]
}

# One row per ballot and one column per pie, holding 1, 2, 3 or NA
read_ballots <- function(tab, pies) {
  heading <- as.character(unlist(tab[1, ]))
  columns <- setdiff(which(!is.na(heading) & nzchar(heading)), 1)
  rows <- grep("^Ballot", tab[[1]])
  ids <- vapply(heading[columns], match_pie, "", pies = pies, USE.NAMES = FALSE)
  if (anyDuplicated(ids)) stop("Two ballot headings match one pie: ", ids[anyDuplicated(ids)])
  if (length(left <- setdiff(pies$id, ids))) stop("Not on the ballot: ", paste(left, collapse = ", "))
  matrix(suppressWarnings(as.integer(as.matrix(tab[rows, columns]))), length(rows), dimnames = list(NULL, ids))
}

# The club's ranked-choice rule, from the voting record's README:
# - a pie wins with more than half of the first choices still in play
# - otherwise every pie tied for the fewest goes out together, unless that would leave
#   only one, and then the ones with the least total support go out
# Returns the round each pie lasted to, its first choices in that round and its total support.
# The "rounds" attribute holds the totals of each round, for the drawing on the meetup page.
count_votes <- function(ballots) {
  support <- colSums(!is.na(ballots))
  out <- data.frame(id = colnames(ballots), round = 0L, first = 0L, support = support, winner = FALSE)
  active <- colnames(ballots)
  round <- 0L
  rounds <- list()
  repeat {
    round <- round + 1L
    choice <- apply(ballots[, active, drop = FALSE], 1, function(b) if (all(is.na(b))) NA else active[which.min(b)])
    first <- table(factor(choice, active))
    at <- match(active, out$id)
    out$round[at] <- round
    out$first[at] <- as.integer(first)
    lead <- names(first)[first == max(first)]
    counts <- as.list(setNames(as.integer(first), names(first))[first > 0])
    if (max(first) * 2 > sum(first) || length(active) == 1) {
      rounds[[round]] <- list(counts = counts)
      break
    }
    last <- active[first == min(first)]
    if (length(active) - length(last) < 2) last <- last[support[last] == min(support[last])]
    if (length(last) == length(active)) stop("A full tie for first. Settle it by the Pie Laws and add the placings by hand.")
    active <- setdiff(active, last)
    rounds[[round]] <- list(counts = counts, out = I(last), moves = count_moves(ballots, choice, last, active))
  }
  out$winner[out$id == lead] <- TRUE
  attr(out, "rounds") <- rounds
  out
}

# Where the votes of the pies that just went out go next: how many, to which pie, and
# whether it was those voters' second or third choice. No "to" means the ballots had no picks left.
count_moves <- function(ballots, choice, last, active) {
  moving <- which(choice %in% last)
  if (!length(moving)) return(list())
  key <- vapply(moving, function(i) {
    left <- ballots[i, active]
    if (all(is.na(left))) return(paste(choice[i], "", "", sep = "|"))
    paste(choice[i], active[which.min(left)], min(left, na.rm = TRUE), sep = "|")
  }, "")
  lapply(sort(unique(key)), function(k) {
    part <- strsplit(k, "|", fixed = TRUE)[[1]]
    move <- list(from = part[1], votes = sum(key == k))
    if (length(part) == 3) move <- c(move, list(to = part[2], choice = as.integer(part[3])))
    move
  })
}

# Everything the meetup page draws: votes cast, each pie's first, second and third choices, the rounds,
# and each ballot's pies in order. Ballots carry no names and are sorted, so nothing shows whose is whose.
make_rounds <- function(ballots) {
  support <- lapply(colnames(ballots), function(id) vapply(1:3, function(k) sum(ballots[, id] == k, na.rm = TRUE), 0L))
  picks <- lapply(seq_len(nrow(ballots)), function(i) {
    ranked <- ballots[i, ]
    ranked <- ranked[!is.na(ranked)]
    if (!identical(sort(as.integer(ranked)), seq_along(ranked))) stop("A ballot skips or repeats a rank")
    names(sort(ranked))
  })
  picks <- picks[order(vapply(picks, paste, "", collapse = " "), method = "radix")]
  list(votes = nrow(ballots), support = setNames(support, colnames(ballots)), rounds = attr(count_votes(ballots), "rounds"),
       ballots = lapply(picks, I))
}

# Placings go by how long a pie lasted, then first choices, then total support.
# Pies equal on all three tie. Two pies by one baker share the better one's placing.
make_results <- function(ballots, pies) {
  count <- count_votes(ballots)
  score <- count$winner * 1e9 + count$round * 1e6 + count$first * 1e3 + count$support
  baker <- pies$baker[match(count$id, pies$id)]
  best <- tapply(score, baker, max)
  place <- rank(-best, ties.method = "min")
  opening <- colSums(ballots == 1L, na.rm = TRUE)
  out <- lapply(seq_along(count$id), function(i) {
    mine <- place[[baker[i]]]
    c(list(place = mine),
      if (sum(place == mine) > 1) list(tied = TRUE),
      if (sum(baker == baker[i]) > 1) list(pair = TRUE),
      list(firstChoiceVotes = opening[[count$id[i]]]))
  })
  names(out) <- count$id
  out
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
  show("Needs a placing (no ballots in the voting record yet):", setdiff(pies$id[pies$meetup > 1], results))
  show("New bakers to add (src/content/bakers.json):", setdiff(pies$baker, bakers))
  show("Meetups to name (src/content/meetups.json):", setdiff(meetups$number, fromJSON("src/content/meetups.json")$number))
  show("Pies that were renamed or removed in the sheet:", setdiff(text, pies$id))
  cat("\n", length(setdiff(pies$id, photos)), " pies have no photo yet.\n", sep = "")
}

main <- function() {
  db <- Sys.getenv("PIE_DB_ID")
  votes <- Sys.getenv("PIE_VOTES_ID")
  if (!nzchar(db) || !nzchar(votes)) stop("Set PIE_DB_ID and PIE_VOTES_ID in ~/.Renviron first. See the top of this script.")
  read_tab <- function(tab) as.data.frame(googlesheets4::read_sheet(db, sheet = tab, col_types = "c", .name_repair = "minimal"))
  pies <- make_pies(read_tab("Pies"))
  meetups <- make_meetups(read_tab("Meetings"))
  if (anyDuplicated(pies$id)) stop("Two pies would share an id: ", pies$id[anyDuplicated(pies$id)])
  # Meetups before ranked choice have no tab in the voting record, so their placings stay as they are
  results <- fromJSON("src/data/results.json", simplifyVector = FALSE)
  rounds <- list()
  tabs <- grep("^Meeting [0-9]+$", googlesheets4::sheet_names(votes), value = TRUE)
  for (tab in tabs) {
    own <- pies[pies$meetup == as.integer(sub("Meeting ", "", tab)), ]
    sheet <- as.data.frame(googlesheets4::read_sheet(votes, sheet = tab, col_names = FALSE, col_types = "c", .name_repair = "minimal"))
    if (!nrow(own) || !any(grepl("^Ballot", sheet[[1]]))) next
    ballots <- read_ballots(sheet, own)
    results[own$id] <- make_results(ballots, own)[own$id]
    rounds[[as.character(own$meetup[1])]] <- make_rounds(ballots)
  }
  save_json(results[intersect(pies$id, names(results))], "src/data/results.json")
  save_json(rounds, "src/data/rounds.json")
  save_json(pies, "src/data/pies.json")
  save_json(meetups, "src/data/meetups.json")
  report(pies, meetups)
}

if (sys.nframe() == 0) main()

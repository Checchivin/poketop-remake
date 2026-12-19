# Poketop · Mossbank Valley 0.2.0

Mossbank’s six cottages are open. Each explorer can go indoors with their companion while the rest of the party stays on the trail. The Missing Beat is a shared side quest that can start as soon as the Music Room opens. The three original quests start at Scout Mae.

## Run in XAMPP

1. Use XAMPP with PHP 8.0 or later and PDO SQLite enabled. Put this checkout anywhere under Apache’s document root, such as `htdocs/games/poketop-remake`, and start Apache in the XAMPP control panel.
2. Open the folder URL with a trailing slash, for example `http://localhost/games/poketop-remake/`. Include your port if Apache uses one, such as `:8080`. The root of the checkout is the game. The browser loads its scripts, fonts, art, and audio locally.
3. Open `check.php` under that same URL on the host to check PHP, the configured save path, and an in-memory two-player trip through Scout Lodge. It leaves the family save unopened.
4. On the first visit, create the guide with a name and four-digit PIN. Choose **Players** for the table code and local address. On each other device on the same Wi-Fi, open the host computer’s LAN address with the same port and folder, choose **New player**, and enter the code. Allow Apache through the host firewall on the home network if needed. To return, use **Sign in** with the saved name and PIN. The table has eight slots including the guide.

Use the arrows, WASD, the touch pad or tap a floor tile to move. Tap a doorway, use the nearby gold button, or press **E** to enter or leave. **Map**, **Journal**, **Players → Find**, and **Bag → Visit pantry** can take you there on foot. Press **Esc** or start walking in another direction to cancel a route. A refresh resumes at the last confirmed tile. The speaker button remembers its setting on each browser. Dialogs offer **Read with me** when the device has a local English voice.

## Save location, backup and rollback

- The Mac default is `/Users/Shared/Poketop-XAMPP/mossbank.sqlite3`. On other platforms the save is in `Poketop-XAMPP/mossbank.sqlite3` beside the document root. An existing absolute `POKETOP_SAVE` override continues to take precedence. Keep that file outside the served tree. Apache needs write access to its directory and the file so SQLite can commit updates.
- Stop Apache before changing releases. Copy the save and any SQLite sidecar files next to it to a private backup location outside the document root. Keep the previous release’s files as well. Start this release with the same save configuration. The first authenticated request upgrades an old save in one SQLite transaction. Existing explorers retain their names, PINs, sessions and progress. Old locations default to Mossbank, and invalid positions move to a reachable tile. Reopening an upgraded save leaves valid locations intact.
- To roll back, stop Apache, keep a separate copy of the upgraded save and any sidecars, and restore both the prior release and its matching pre-upgrade backup. Any play since the backup stays in the upgraded copy. Restart Apache and refresh all devices after changing releases.
- For development and demonstrations, set `POKETOP_SAVE` to a fresh disposable file outside the document root. Only the regular game opens the configured save. The automated PHP suite creates and deletes its own temporary SQLite file.

## Five-minute family playtest

Start at **Scout Mae** with the parent as guide and the child signed in on a second device. Both explorers start near camp. **Journal → Walk to Scout Mae** takes you to her.

1. **Minute 1.** Let Mae tell you about the lost bell. The child uses **Map → Music Room**, and the parent uses **Bag → Visit spring**. Open **Players** and read each other’s location. The child meets Jun and offers to help.
2. **Minute 2.** The parent follows **Journal → Walk to Seed Library**. Try Oak Leaf first, then pick **Red Leaf**. Ask the child to read the clue now visible in their journal.
3. **Minute 3.** The child follows the journal to the **Drum Workshop**, plays Tern’s two beats, taps three more, and tries the rhythm. The parent can tell the group what the drumming sounds like from the library using **Guide → Tell a story**.
4. **Minute 4.** The child follows the journal to the drum in the **Music Room**, taps it, then rings the bell. Both devices show the band playing. Listen if sound is on. Refresh the child’s device and confirm that it returns to the finished Music Room.
5. **Minute 5.** Meet using **Bag → Visit pantry** or **Players → Find**. At Pip’s counter, count two coins back, buy two berries, and use the main quest button to continue toward the red log. Replay the story from the guide desk whenever you want another outing. The music stamp stays earned.

## Regression checks

Run these checks from the checkout root on Mac.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/regression.php
(for file in *.php tests/*.php; do /Applications/XAMPP/xamppfiles/bin/php -l "$file" || exit; done)
(for file in art.js map.js game.js; do node --check "$file" || exit; done)
git diff --check
```

Use `php` in place of XAMPP’s absolute PHP path on platforms where the configured PHP is already on the command line. The regression suite checks all eight spawns and map interactions, independent and simultaneous travel, rejected requests and rollback, campaign rewards and duels, solo and shared music, group rolls, and an old SQLite save reopened after migration. Its race tests use two PHP processes and one disposable database. PHP test entry points return 404 when requested over HTTP.

### Browser regression and screenshots

The browser regression uses Node 24 and a disposable Chrome profile. These are development tools. Run it against a game on loopback with a fresh `POKETOP_SAVE` file. The runner checks that `check.php` reports the exact supplied path and that the table is empty before it creates test players.

For example, serve the checkout on port 18920 using XAMPP Apache. Set `POKETOP_SAVE` to a temporary file in the test instance, such as with Apache’s `SetEnv POKETOP_SAVE /private/tmp/poketop-release-020/game.sqlite3`. Start Chrome in another terminal.

```sh
test_profile=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless \
  --remote-debugging-port=18921 --remote-debugging-address=127.0.0.1 \
  --user-data-dir="$test_profile" --no-first-run --disable-background-networking about:blank
```

Run the browser test with the local folder URL and disposable save configured on your host.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Mossbank%20Family/' \
  /private/tmp/poketop-release-020/game.sqlite3 docs/screenshots 18921
```

This release passed the PHP suite and browser runner with XAMPP Apache 2.4.56 and PHP 8.2.4. The browser runner used two isolated Chrome sessions and desktop, tablet, and phone viewports. It checked the crossed-room journal and tune, live roster and map, Find, refresh, reconnect, held input, keyboard cancellation, touch walking, zoom, pantry purchase, all valid cargo splits, and clean browser logs. The audio contexts both reached the running state. Physical devices, LAN joining, speaker output, and local speech still need the manual check below.

| Cottage | In-game screenshot |
| --- | --- |
| Scout Lodge | [Desktop](docs/screenshots/scout-lodge.png) |
| Music Room | [Portrait phone](docs/screenshots/music-room-phone.png) · [Tablet](docs/screenshots/music-room-tablet.png) |
| Pip’s Pantry | [Desktop](docs/screenshots/pips-pantry-desktop.png) · [Portrait phone](docs/screenshots/pips-pantry.png) · [Landscape phone](docs/screenshots/pips-pantry-landscape.png) |
| Boat House | [Desktop](docs/screenshots/boat-house.png) |
| Seed Library | [Desktop](docs/screenshots/seed-library.png) |
| Drum Workshop | [Portrait phone](docs/screenshots/drum-workshop.png) |

### Manual device checklist

- Put a real phone and a tablet or second computer on the same Wi-Fi. Join over the host’s address and nondefault port. Check sign-in, optional local English speech, and whether both activated devices can hear the band with sound on. Mute one and replay with Jun.
- Tap a cottage’s marked threshold. Hold a movement key through a remote route transition, then release it and check that movement resumes only with a new press. Tap inside the room and in its margins. Rotate the phone, change zoom, and check that the entrance, exit, characters and companion stay visible around the HUD.
- Check **Players** and **Map** while the other device enters and leaves. Follow an explorer between rooms. Cancel midway with the touch pad or **Esc**. Disconnect one device briefly and reconnect indoors.
- With explorers in different rooms, narrate, pause, roll together, and grant a berry. Spawn an encounter inside, then gather. Sign back in with an offline explorer and confirm it returned to camp. Replay the story and check that the music stamp remains.

## Author another room

Use `world.json`. Add an outdoor record in `doors` and a room keyed by a stable map ID in `rooms`. The outdoor trigger uses tile coordinates `x` and `y`. The `anchor` gives the drawn cottage tile and roof palette. Each door includes a unique `id`, `kind: "door"`, `label`, target map `to`, target tile `land`, and arrival `face`. Add the room’s exit in its own `doors` list. Pick reachable landings on both sides and give the doorway clear approaches.

Give the room a name, theme, rectangular grid, and stable object IDs. PHP and JavaScript use the same coordinates and 24-pixel tile size. Room tiles `.`, `r`, `s`, `e`, and `+` are walkable floor, rug, stage, threshold, and reserved spawn space. `#`, `x`, and `~` are walls, furniture and water. Put interactive furniture next to a reachable tile. Give it a paint treatment in `art.js` and, if it changes saved state, validate the interaction in `rules.php` or `locations.php`. Update the map count in the regression and local check, then run the reachable-tile checks with the new route.

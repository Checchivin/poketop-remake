# Poketop 0.3.1 · The Guide’s Reference Shelf

Take the Bell Ferry from Mossbank Valley to Lanternfen in **Bellwater · The Roads That Forgot Their Names**. The crossing is free from the first visit. Friends cards update while the sheet is open, and the guide can keep optional PokéAPI comparisons beside their own Bellwater companions.

## Run in XAMPP

1. Use XAMPP with PHP 8.0 or later and PDO SQLite enabled. Put this checkout anywhere under Apache’s document root, such as `htdocs/games/poketop-remake`, and start Apache in the XAMPP control panel.
2. Open the folder URL with a trailing slash, for example `http://localhost/games/poketop-remake/`. Include your port if Apache uses one, such as `:8080`. The root of the checkout is the game. The browser loads its scripts, fonts, art, and audio locally.
3. Open `check.php` under that same URL on the host to check PHP, the configured save path, and independent in-memory trips through Scout Lodge and across the Bell Ferry. It leaves the family save unopened.
4. On the first visit, create the guide with a name and four-digit PIN. Choose **Players** for the table code and local address. On each other device on the same Wi-Fi, open the host computer’s LAN address with the same port and folder, choose **New player**, and enter the code. Allow Apache through the host firewall on the home network if needed. To return, use **Sign in** with the saved name and PIN. The table has eight slots including the guide.

Use the arrows, WASD, the touch pad or tap a floor tile to move. Tap a doorway, use the nearby gold button, or press **E** to enter or leave. **Map** opens Here, Region and World views. **Journal**, **Players → Find**, and **Bag → Visit pantry** can guide an explorer between maps. Each Bell Ferry crossing asks for **Board** or **Stay here**. Press **Esc** or start walking in another direction to cancel a route. A refresh resumes at the last confirmed tile. The speaker button remembers its setting on each browser. Dialogs offer **Read with me** when the device has a local English voice.

## Save location, backup and rollback

- The Mac default is `/Users/Shared/Poketop-XAMPP/mossbank.sqlite3`. On other platforms the save is in `Poketop-XAMPP/mossbank.sqlite3` beside the document root. An existing absolute `POKETOP_SAVE` override continues to take precedence. Keep that file outside the served tree. Apache needs write access to its directory and the file so SQLite can commit updates.
- Stop Apache before changing releases. Copy the save and any SQLite sidecar files next to it to a private backup location outside the document root. Keep the previous release’s files as well. Start this release with the same save configuration. The first authenticated request upgrades outdoor-only and 0.2.0 saves to schema 3 in one SQLite transaction. Existing explorers keep their names, PINs, sessions, duels, supplies and quest progress. Old locations default to Mossbank. Invalid positions recover on their map, and an unknown map returns the explorer to camp. Previously owned companions with no first-meeting record say “Already a friend.” The next load leaves migrated data intact.
- To roll back, stop Apache, keep a separate copy of the upgraded save and any sidecars, and restore both the prior release and its matching pre-upgrade backup. Any play since the backup stays in the upgraded copy. Restart Apache and refresh all devices after changing releases.
- For development and demonstrations, set `POKETOP_SAVE` to a fresh disposable file outside the document root. The automated PHP suites use disposable files. The guide’s shelf reads the current session from the game save and writes only its separate reference file. Release 0.3.1 keeps gameplay schema 3 without a migration from 0.3.0.

## Guide’s Reference Shelf

Open **Guide desk → Reference shelf**. Online lookups start off for each save. Choose one of your own Bellwater friends, enter a whole number from 1 to 151, and select **Look up**. The shelf checks its local cache first. An explicit miss or **Refresh from PokéAPI** can make one request if online lookups are on. Enabling the setting, switching Red/Blue and Yellow, switching friends, saving, and viewing a saved copy work without contacting PokéAPI.

**Save comparison** asks you to confirm the preview and Bellwater friend. A saved copy retains its own retrieval time and levels even when you refresh the preview. **Try a question** uses your own Bellwater collection and reveals the answer when asked. The shelf belongs to the guide and stays separate from the game’s Friends cards, journal and rewards.

An online lookup sends an HTTPS GET from the XAMPP host to `https://pokeapi.co/api/v2/pokemon/<number>/`. PokéAPI receives the selected number in the path and standard connection metadata such as the host’s public IP. The host sends `Accept: application/json` and `User-Agent: Poketop-Reference/0.3.1`. cURL adds the usual host and encoding headers. Explorer names, PINs, session keys, table codes, Bellwater friend keys, and typed input outside an explicit lookup stay local. The shelf stores the returned name and number, source URL, API version 2, local format version 1, UTC retrieval time, and the two sets of reported level-up moves. Its local cache follows the fair-use guidance, and its two tables use each move’s own version detail. [PokéAPI fair-use policy](https://pokeapi.co/v2#fair-use-policy) · [Pokémon resource](https://pokeapi.co/v2#pokemon) · [Move version fields](https://pokeapi.co/v2#pokemonmoveversion-type)

### Optional PHP cURL and local storage

On the host, open `check.php` to see whether Apache has PHP cURL. If you want online lookups, enable the cURL extension for the PHP build used by XAMPP Apache in its `php.ini` and restart Apache. If the bundled module is disabled on Windows, look for `extension=curl` in Apache’s PHP configuration. The game, the local question, cached previews and saved comparisons work without cURL. [PHP cURL installation](https://www.php.net/manual/en/curl.installation.php)

The shelf uses the full save path plus `.references.sqlite3`. For example, `mossbank.sqlite3` uses `mossbank.sqlite3.references.sqlite3` in the same private directory. Each configured save has its own file. Keep it outside the served tree. To back it up, stop Apache and copy that file and any SQLite sidecars alongside it separately from the game backup. To remove it from the host, use **Clear all references**, or stop Apache and remove just the reference file and its sidecars. Clear all removes saved copies and previews and turns lookups off. **Remove saved comparison** leaves that number’s cached preview available.

### Five-minute offline family check

1. With the host online, open the shelf as the guide, enable lookups, and preview one number. Try both versions and save it beside a Bellwater friend.
2. Turn lookups off and disconnect internet access while leaving home Wi-Fi up. Sign the guide out and back in. Open the shelf and find the saved comparison.
3. On the child’s device, open **Friends** while someone else in the party earns a story friend or discovers Lanternfen. The friend count, gift card or habitat should update in place.
4. Take the ferry to Lanternfen and finish the hut lamps if they are still open. Visit Wick and choose **Walk with Wick** once befriended.
5. Take the ferry home and visit Pip’s pantry. The guide can reopen the saved comparison and reveal a **Try a question** answer during the outing.

## Five-minute family playtest

Start near Scout Mae. The parent and child each control their own explorer.

1. The parent goes to **Seed Library**. The child uses **Journal → Follow the lantern clue** to find Boatman Sol. If Sol needs help, his **Help Sol** choice still opens the eight-crate puzzle. Read the blank ticket and walk to the marked boarding pier.
2. Choose **Board** and show the parent **Map → World** on their own screen. Lanternfen appears as the child arrives. The parent can stay in the library while the child walks to Nella.
3. Let the child read the signs by the bell, boat and net. Choose the sign by the net. **Reedcross** appears on both docks and in the party’s atlas.
4. Follow the plank trail to the **Lamp Keeper’s Hut**. The parent can read the lantern note from Mossbank’s Boat House, or choose **Players → Find**, then **Board** to join the child. Count two glowing lamps and light three more.
5. Choose the snail nest or the night boat. Both explorers get the Lanternfen stamp and can see their choice in the journal. Refresh in the hut, then use **Bag → Visit pantry**. Look for the shorter lantern path on the return trip.

For a **10–15 minute outing**, let the child explore both trails, befriend Wick on Firefly Boardwalk, practice the lamps again, and stop at Scout Lodge for the Briarwood letter. Then pick up the unfinished Mossbank story. **Gather** keeps all progress. **Replay story** resets the original story and reopens The Missing Beat while retaining its stamp. The lantern clues, ending, shortcut and stamp stay earned. Each explorer can change their tracked story in the journal. The choice is saved on that browser.

## Regression checks

Run these checks from the checkout root on Mac.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/regression.php
/Applications/XAMPP/xamppfiles/bin/php tests/references.php
(for file in *.php tests/*.php; do /Applications/XAMPP/xamppfiles/bin/php -l "$file" || exit; done)
(for file in *.js; do node --check "$file" || exit; done)
git diff --check
```

Use `php` in place of XAMPP’s absolute PHP path on platforms where the configured PHP is already on the command line. The suite covers all ten maps, both travel graphs, all eight spawns, the original campaign and music quest, Wick, both lantern endings, first meetings, independent travel, and old saves reopened after migration. Its races use two PHP processes and one disposable SQLite database. PHP test entry points return 404 over HTTP.

### Browser regression and screenshots

The browser regression uses Node 24 and a disposable Chrome profile. These are development tools. Run it against a game on loopback with a fresh `POKETOP_SAVE` file. The runner checks that `check.php` reports the exact supplied path and that the table is empty before it creates test players.

For example, serve the checkout on port 18920 using XAMPP Apache. Set `POKETOP_SAVE` to a temporary file in the test instance, such as with Apache’s `SetEnv POKETOP_SAVE /private/tmp/poketop-release-031/current.sqlite3`. Start Chrome in another terminal.

```sh
test_profile=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless \
  --remote-debugging-port=18921 --remote-debugging-address=127.0.0.1 \
  --user-data-dir="$test_profile" --no-first-run --disable-background-networking about:blank
```

Run the browser test with the local folder URL and disposable save configured on your host.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Current%20Mossbank/' \
  /private/tmp/poketop-release-031/current.sqlite3 /private/tmp/poketop-release-031/current-captures 18921
```

Use a separate disposable save for each campaign variant. The second variant takes the ferry round trip before visiting Scout Mae. Both verify Sol’s **Help Sol** choice and finish all three Mossbank quests.

```sh
php_xampp=/Applications/XAMPP/xamppfiles/bin/php
test_data=/private/tmp/poketop-release-031
"$php_xampp" tests/browser.php 'http://127.0.0.1:18920/Current%20Before%20Mossbank/' \
  "$test_data/current-before.sqlite3" "$test_data/current-captures" 18921 campaign-before
"$php_xampp" tests/browser.php 'http://127.0.0.1:18920/Current%20After%20Mossbank/' \
  "$test_data/current-after.sqlite3" "$test_data/current-captures" 18921 campaign-after
```

The reference suite validates exact fixture rows, authorization, cache lifecycle, separate saves and unchanged game rows. Its PHP process races cover pending fetches, expiry, disable and re-enable, clear and re-enable, and logout.

### Reference browser scenario

Use a fresh disposable save for each mode. The `reference` mode requires a fake transport scoped to its loopback Apache test alias. The normal game endpoint has no fixture switch. Generate the prepend file outside the document root from the CLI.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/reference-browser-fixture.php \
  > /private/tmp/poketop-release-031/reference-prepend.php
```

In the isolated test Apache configuration, use your checkout path in the alias and enable the prepend only for that alias’s reference endpoint.

```apache
Alias "/Fixture Mossbank/" "/Applications/XAMPP/xamppfiles/htdocs/github/poketop-remake/"
<Location "/Fixture Mossbank/">
    SetEnv POKETOP_SAVE /private/tmp/poketop-release-031/fixture.sqlite3
</Location>
<Location "/Fixture Mossbank/references.php">
    php_value auto_prepend_file "/private/tmp/poketop-release-031/reference-prepend.php"
</Location>
```

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Fixture%20Mossbank/' \
  /private/tmp/poketop-release-031/fixture.sqlite3 /private/tmp/poketop-release-031/reference-captures 18921 reference
```

The runner verifies the fixture before enabling lookups. The automated fixture suite needs only loopback networking. The screenshots below show invented fixture data. The separate live check used the normal endpoint and retrieved #9, Blastoise, with both Red/Blue and Yellow groups on XAMPP. It turned online lookups off afterward.

```sh
/Applications/XAMPP/xamppfiles/bin/php tests/browser.php \
  'http://127.0.0.1:18920/Live%20Mossbank/' \
  /private/tmp/poketop-release-031/live.sqlite3 /private/tmp/poketop-release-031/reference-captures 18921 reference-live
```

| Reference scene | In-game screenshot |
| --- | --- |
| Preview beside a Bellwater card | [Comparison](docs/screenshots/references/comparison.png) |
| Saved record after signing back in | [Offline shelf](docs/screenshots/references/offline-shelf.png) |
| The child’s original collection | [Friends](docs/screenshots/references/child-friends.png) |

| Scene | In-game screenshot |
| --- | --- |
| World atlas after the first landing | [Desktop](docs/screenshots/lanternfen/bellwater-atlas.png) · [Portrait phone](docs/screenshots/lanternfen/bellwater-phone.png) |
| Lanternfen’s dock | [Reedcross](docs/screenshots/lanternfen/reedcross-dock.png) |
| Five lanterns | [Lamp Keeper’s Hut](docs/screenshots/lanternfen/lamp-keeper-puzzle.png) |
| Shared lantern outcome | [Lanternfen stamp](docs/screenshots/lanternfen/lanternfen-ending.png) |
| Wick | [Firefly Boardwalk](docs/screenshots/lanternfen/wick-boardwalk.png) |

### Verified for 0.3.1

The unmodified 0.3.0 suite and its three browser modes passed first. For 0.3.1, PHP regression and reference tests, PHP and JavaScript syntax checks, and `git diff --check` passed. The default browser run, both campaign variants, and the fixture shelf scenario passed with Chrome and XAMPP Apache 2.4.56 / PHP 8.2.4 on port 18920. The Chrome runner uses separate windows and targets visible controls so mobile and desktop sessions can be exercised from one test profile.

### Manual device checklist

- Join from a real phone and a second device on the same Wi-Fi, using the invitation’s LAN address, escaped folder and port. Turn off each device’s internet access while keeping the local Wi-Fi connection. Try optional local English read-aloud and listen for the stamp chime with sound enabled.
- Near a pier, hold a direction through crossing and release it. Check that the explorer waits for a new press on the other shore. Rotate and zoom on both devices. Open the atlas while the other explorer enters and exits the hut.
- Try the ending you did not choose on a separate disposable table. Verify the lit night boat or glowing snail tracks on both screens, including after refreshing. With the guide elsewhere, try narration, berries and a group roll.

## Authoring

See [the Bellwater region plan](docs/bellwater.md) for the twelve reserved regions, all 19 links, the Foxglove Lane example, and map and companion authoring.

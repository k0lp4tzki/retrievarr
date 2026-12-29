# Guide

[← Start page](README.md)

Radarr and Sonarr search for a title thoroughly once. After that, they only watch for new releases, so older gaps stay open. Retrievarr finds them and has the apps search again: for everything that is missing, and for replacements for files that do not match your profile yet.

Radarr and Sonarr decide what gets downloaded, based on your profile. Retrievarr only decides what they search for, when and how often. **It searches nothing on its own.** It starts with a dry run, which shows what would be searched, in which order and why. You have to switch on searching for each app separately.

## Getting started

To run it permanently on a server, take the [containers](#docker-and-unraid). To try it out or to work on it, all you need is [Bun](https://bun.sh) 1.4 or later. The program needs no other packages. You can connect Radarr from 5.10.4 and Sonarr from 4.0.10. Older versions leave out details in their answers without saying so.

To try it out, there is a demo with invented movies and series, without a real Radarr or Sonarr. In it, the simulated Radarr has already been searching for a few days, while Sonarr is still in the dry run. When the demo ends, everything is deleted, including the account:

```
bun run demo
```

With your own apps:

```
bun run start
```

1. On the first start, the address of the page and a setup code appear. The code is valid until the account has been created, or until the next start at the latest.
2. Use the code to create your account on the page. The password needs 12 to 200 characters.
3. Connect Radarr and Sonarr. You find the API key there under Settings, General, Security.
4. Look under "Up next" to see what would be searched.

Retrievarr checks your apps on every start, every six hours after that, and whenever you click "Check now".

The page follows the light or dark colors of your system. At the bottom of the menu, you can choose one of them for good.

The program runs as long as the window is open. What appears in it is the log. There is no log file. You can stop the program with Ctrl+C. If you select text in the window on Windows, such as the setup code, the output stops until you press Esc or Enter. Retrievarr itself keeps running, and the log catches up afterwards. To run it permanently on Linux, set up a service, for example with systemd. Even with `nohup`, it ends together with the terminal.

The demo and the real program use the same port. While one of them is running, the other one does not start. You can run both at once with a different `RETRIEVARR_PORT` and in two different browsers, because in the same browser one signs you out of the other.

## Docker and Unraid

The image is `ghcr.io/k0lp4tzki/retrievarr`. If you want to build it yourself: `docker build -t ghcr.io/k0lp4tzki/retrievarr:0.4.0 -t ghcr.io/k0lp4tzki/retrievarr:latest .`

Retrievarr consists of two containers from the same image. Only this way are the stored keys out of reach for the page.

| Container | Task |
|---|---|
| `retrievarr` | The page, on port 7387. Has no access to the stored keys |
| `retrievarr-worker` | Asks Radarr and Sonarr and starts the searches. Holds the keys, has no port |

**The searches run in the worker.** If you stop only `retrievarr`, they go on. To end them, stop `retrievarr-worker`.

**Unraid**

1. Run this once in the terminal. If your appdata is somewhere else, change the paths:

   ```
   mkdir -p /mnt/user/appdata/retrievarr/web /mnt/user/appdata/retrievarr/worker && chown root:root /mnt/user/appdata/retrievarr && chmod 755 /mnt/user/appdata/retrievarr && chown 47381:47380 /mnt/user/appdata/retrievarr/web && chown 47382:47380 /mnt/user/appdata/retrievarr/worker && chmod 700 /mnt/user/appdata/retrievarr/web /mnt/user/appdata/retrievarr/worker
   ```
2. Copy both files from the folder [unraid](unraid) to `/boot/config/plugins/dockerMan/templates-user` on the server. In that folder, their names have to begin with `my-`, for example `my-retrievarr.xml`.
3. Under Docker, click "Add Container", choose the template, and do the same for the second one. The order does not matter.
4. The log of `retrievarr` shows the setup code. Open the page at the IP address of the server, port 7387.

Never run "New Permissions" over appdata, because it opens all files to everyone. Retrievarr then ends within a minute. "Docker Safe New Perms" is fine. The "Console" button does not work, because there is no shell in the image.

**Other systems**

[compose.yaml](compose.yaml) contains both containers. The commands for the folders are at its top. Then run `docker compose up -d`.

**Addresses of Radarr and Sonarr**

Enter the IP address of the server with the port, for example `http://IP-ADDRESS:7878`. From within a container, `localhost` means the container itself, and names such as `http://radarr:7878` work only in a network that you have created for that. If an app has an address of its own, take that one. On Unraid, "Host access to custom networks" has to be switched on for this.

**Backups**

- The secret that opens the keys is in the Docker volume `retrievarr-secret`, and therefore not in a backup of appdata. If the volume is lost, for example with a new `docker.img`, you enter the keys again. Everything else stays.
- Protect a backup of appdata all the same. Radarr and Sonarr keep their own keys in there in plain text.
- **To restore one:** stop both containers, restore, start them, press the emergency stop at once, and then check settings and switches. An older state may have forgotten an emergency stop, and the old password counts again.

**Updates and moving**

- Update both containers together. With `compose.yaml`, enter the new version in both image lines, then run `docker compose up -d`. As long as their versions differ, searches go on, but nothing can be changed. The emergency stop works all the same.
- If the page was open during the update from 0.3, load it again. Until then, the overview shows an error. From 0.4 on, the page does this by itself, unless you are in the middle of something.
- If Retrievarr was running on another computer, end it there first. On the server, you begin anew. What was searched during the last 7 days waits there as well, but the limits start from zero. So switch searching on only 24 hours after the last search of the old one.

If a container does not start, its log gives the reason, and with wrong rights also the command that repairs them.

## Switching on searches

If you are happy with the plan, use the switch "Search" of an app in the overview and confirm it with your password. Two things matter before you do:

- **Switch off Newtarr, Huntarr and anything similar.** Otherwise everything is searched twice.
- **Set up a recycling bin in Radarr and Sonarr.** Without one, every file that an app replaces with a better one is gone at once and for good. If you have only just set it up, click "Check now" in the overview first, so that Retrievarr learns about it. If you want to search without one anyway, you have to confirm that separately.

After that it continues on its own, one search after the other:

- **Limits:** By default, each app gets at most 5 searches per hour, which is one every 12 minutes, and 50 in 24 hours. Once the 50 are used up, it continues as soon as the first of them is 24 hours old. The highest values you can set are 20 and 200. Neither a restart nor a newly created connection resets the count.
- **Sites with a limit of their own:** If a site only allows a certain number of requests in 15 minutes, lower the limit per hour. With 4, there are at least 15 minutes between two searches of the same app, and the settings show this next to the number. Each connected app has a count of its own, also a second Radarr, so two apps together can search twice as often. One search can cause several requests to a site, and those that the apps make on their own come on top.
- **Waiting times:** Something that was searched and is still open gets its next turn only after 7 days, then after 14, then after 30, and from then on every 90 days. Searches that do not come from Retrievarr count as well.
- **Pauses:** Retrievarr waits if 20 downloads are already pending in an app, if less than 50 GB would stay free on its disk, if the app reports that no indexer or no download client is ready, or if someone else is searching there at the moment. The overview gives the reason. What passes by itself is behind "Why?".
- **Vanished files:** If more than 20 files are suddenly missing in an app, perhaps only a disk is not connected. Retrievarr then searches nothing there until the app finds them again or you say that they are really gone.
- **Emergency stop:** As soon as searching is switched on for an app, the button for it is on every page. It applies to all apps and stays in force after a restart. You can only lift it with your password. Retrievarr cannot call back a search that an app has already taken over, and its downloads continue as well. If the emergency stop does not get through, the page tells you. In that case, stop the program, or the container `retrievarr-worker`. That ends the searching too.

The overview counts down to the next search and shows how much of the limits is used up. The calendar below shows what was searched in the last 14 days, and what is planned for the next 14 as things stand now. You can see each single search, and whether a download started right away, under "History".

## Where the API key is kept

You enter the key only on the page. **It is stored only in encrypted form** (AES-256-GCM), in the database `data/worker/worker.db`. There is deliberately no way to pass it in through variables or files, because it would be there in plain text.

- A random secret is used to decrypt it. With containers, it is in a Docker volume of its own. Otherwise, it is in your user folder under `.retrievarr/master.key`, so it is neither in the data folder nor in the project folder. A copy of these folders is therefore not enough to read the keys.
- **Never back up the data folder and the secret together in one place.** Whoever has both can read the keys. This cannot be avoided, because the program is meant to start without you as well. Take care if you back up your whole user folder: if the project is in it, the backup contains both. In that case, exclude `.retrievarr`.
- If the secret is lost, you simply enter the keys again.
- The log, the event list, error messages and the page itself never contain the key. A test starts the whole program and looks for the key in every file and every output, even in disguised form.
- If you change the address, you have to enter the key again. That way, nobody can use the page to redirect a stored key to someone else's server.
- **In transit**, only HTTPS protects it. If the address of an app begins with `http://` and the app runs on another device, the key can be read on the network with every request to the app, so several times an hour while searching is switched on. Retrievarr cannot prevent that. The remedy is HTTPS on the app itself, with a certificate from a public certificate authority such as Let's Encrypt that matches the address you entered. Retrievarr rejects any others, even if your browser trusts them. They count only if you name their file in `NODE_EXTRA_CA_CERTS`. If they come from your own certificate authority, name its root certificate there.

## Settings

You set everything you need day to day on the page. In the containers, everything is fixed except for `RETRIEVARR_PUBLIC_URL`, `RETRIEVARR_TRUSTED_PROXIES` and `NODE_EXTRA_CA_CERTS`. When it starts, the program reads these environment variables. If it finds an unknown name that begins with `RETRIEVARR_`, it does not start, so that no typo goes unnoticed. Give the full path for folders and files. The program does not expand shortcuts such as `~`, and does not start with those either.

| Variable | Meaning | If not set |
|---|---|---|
| `RETRIEVARR_HOST` | IP address at which the page can be reached | `127.0.0.1`, so only this computer |
| `RETRIEVARR_PORT` | Port of the page | `7387` |
| `RETRIEVARR_PUBLIC_URL` | Address behind a reverse proxy, such as `https://retrievarr.example.org` | none |
| `RETRIEVARR_TRUSTED_PROXIES` | IP addresses of these proxies, separated by commas | none |
| `RETRIEVARR_DATA` | Data folder | `data` in the project folder |
| `RETRIEVARR_SECRET_FILE` | File with the secret for decryption, outside the data folder | `.retrievarr/master.key` in the user folder |
| `RETRIEVARR_SOCKET` | Connection between the two processes | set by `bun run start` itself |
| `NODE_EXTRA_CA_CERTS` | PEM file with a self-signed certificate of Radarr or Sonarr, or with the root certificate of your own certificate authority | none |

## Access from other devices

Without containers, only this computer can reach the page by default. In a container, it is open to your home network, as described under "Without HTTPS". There are two ways to open it to other devices:

- **With HTTPS (recommended):** A reverse proxy on the same computer accepts the connection. Set `RETRIEVARR_PUBLIC_URL` to the address you open in the browser, and `RETRIEVARR_TRUSTED_PROXIES` to `127.0.0.1`. With containers, that is another address, see below. The proxy has to pass on the `Host` header unchanged and set `X-Forwarded-For` itself. In nginx, you do it like this:

  ```
  proxy_set_header Host $http_host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  ```

  If the proxy runs on another device, the connection between it and Retrievarr is not encrypted, although the browser shows HTTPS.

  **With containers**, the proxy never arrives from `127.0.0.1`, but from its own address in the network of Docker, or from the gateway of that network. Sign in once through the proxy: the event list shows the address that belongs into `RETRIEVARR_TRUSTED_PROXIES`. Without it, everyone counts as one address, and wrong passwords from anyone can block new sign-ins for you as well. Give a container with a proxy a fixed address, because it can change otherwise. If the proxy runs on the server itself, open the port only for it, as `127.0.0.1:7387:7387`. Otherwise others could pretend to be any address.
- **Without HTTPS:** Set `RETRIEVARR_HOST` to the IP address of the server, which is not needed with containers, and open the page with that address. Under a name such as `http://nas:7387`, Retrievarr answers only if exactly that is in `RETRIEVARR_PUBLIC_URL`. Everything can then be read on your own network: the password and the API key when you enter them, and your session with every click. Someone who intercepts just one click can use the page as you do for up to seven days, unless you sign out before that. Only what asks for the password again stays closed to them, such as switching searching on. Someone who intercepts the password can sign in at any time. The only remedy is to set up HTTPS first and then choose a new password. Nobody gets to see stored keys this way.

Never expose the port directly to the internet. There is no switch that turns the login off.

## Forgotten password

```
bun run reset-login
```

With containers:

```
docker exec retrievarr bun src/container.ts reset-login
```

This removes the account and all sessions and gives you a new setup code. Connections and settings stay. This is deliberately not possible through the page. If Retrievarr runs with `RETRIEVARR_DATA`, set the variable here as well. The command names the folder in which it did the reset, and aborts if no account was ever created there.

## Limits of version 0.4

- **Experience with real apps is only just beginning.** The first searches in a real Sonarr started downloads without errors. Whether everything was imported correctly has not been evaluated yet, and neither have searches in a real Radarr. So begin with one app and small limits, and look at the first results.
- The containers are tested on GitHub, but nobody has used them on a real server for longer yet.
- The calendar is an estimate. Searches without success come back later, and new gaps appear. New releases are not in it, because Radarr and Sonarr find most of them on their own.
- Retrievarr does not check yet whether a download was also imported. Quiet hours are still missing too, and so is protection against an app replacing the same title again and again.
- Without containers, that is with `bun run start`, both processes run under your user account. **Any program that runs under your user account can therefore read the database and the secret, and with them the keys.** Only with separate containers is access limited to those who have root rights on the server. Then the process with the page cannot read the stored keys either, even if someone takes it over.
- On Windows, the program does not check file permissions. Put the folder of the program in your user profile, because the data is in there too.
- On Linux, all tests passed in the [first run on GitHub](docs/ci.md#the-first-run), but nobody has used Retrievarr there for longer yet.
- The image is for x86 processors only (amd64). There is no login with a second factor yet.
- An independent review by a human is still to come. Until then, Retrievarr does not belong on the internet.

## Development

```
bun install
bun run check
bun dev/prove-tests.ts
```

`check` checks types, the links in the documents, all tests and known vulnerabilities in the two development packages. The tests start the whole program and also operate the page, though in a tiny simulated browser. Whether it looks good is something a person has to judge. `dev/check-image.ts` tests the finished image and needs Linux with Docker. `prove-tests` checks the tests themselves: it builds typical mistakes into copies of its own, several at the same time, and reports every one that the tests do not notice.

| Folder | Content |
|---|---|
| `src/web` | Page, account and sessions. Cannot open stored keys, a key that is entered passes through once |
| `src/worker` | Connections, encryption, access to Radarr and Sonarr, plan and searches. No network port |
| `src/shared` | List of commands between the two, and shared checks |
| `src/container.ts`, `docker`, `unraid` | Start in a container, settings and templates for it |
| `test`, `dev` | Tests, demo with invented data, check of the tests |

What Retrievarr is meant to do is described in [CONCEPT.md](CONCEPT.md), the security rules in [SECURITY-CONCEPT.md](SECURITY-CONCEPT.md). License: [AGPL-3.0](LICENSE).

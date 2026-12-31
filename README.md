<div align="center">

# Hoshi Reader Desktop

![Language](https://img.shields.io/github/languages/top/Manhhao/Hoshi-Reader-Desktop)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-lightgrey)
![License](https://img.shields.io/github/license/Manhhao/Hoshi-Reader-Desktop)

This fork is based on [Hoshi Reader Desktop](https://github.com/Manhhao/Hoshi-Reader-Desktop) **1.3.3** and focuses on improving the user interface on **Windows**.

</div>

## UI changes

- Migrated UI components from [daisyUI](https://daisyui.com/) to [Bits UI](https://bits-ui.com/).
- Added a custom Windows title bar with integrated window controls.
- Redesigned the home screen, bookshelf and reading statistics, with a collapsible sidebar and a dedicated book search page.
- Updated the reader toolbar, table of contents, image gallery and Sasayaki audiobook controls.
- Refined the layout of dictionary search results and in-reader lookup pop-ups.
- Replaced native context menus for books, text selections and audio sources with menus that match the app’s theme.
- Standardized the appearance of dialogs, settings and form controls across the app.

## Screenshots

|                            Previous UI                             |                                 Updated UI                                  |
| :----------------------------------------------------------------: | :-------------------------------------------------------------------------: |
|       ![Previous home screen](.github/screenshots/home.png)        |          ![Updated home screen](.github/screenshots/new/home.png)           |
|        ![Previous bookshelf](.github/screenshots/shelf.png)        |           ![Updated bookshelf](.github/screenshots/new/shelf.png)           |
|  ![Previous in-reader dictionary](.github/screenshots/reader.png)  |     ![Updated in-reader dictionary](.github/screenshots/new/reader.png)     |
| ![Previous dictionary search](.github/screenshots/dictionary.png)  | ![Updated dictionary search for 星](.github/screenshots/new/dictionary.png) |
|     ![Previous image gallery](.github/screenshots/gallery.png)     |        ![Updated image gallery](.github/screenshots/new/gallery.png)        |
| ![Previous reading statistics](.github/screenshots/statistics.png) |    ![Updated reading statistics](.github/screenshots/new/statistics.png)    |

### More screenshots

<details>
<summary>Library and book search</summary>

![Book search results](.github/screenshots/new/search.png)

|                              Collapsed sidebar                              |                       Book actions                       |
| :-------------------------------------------------------------------------: | :------------------------------------------------------: |
| ![Bookshelf with the sidebar collapsed](.github/screenshots/new/shelf2.png) | ![Book context menu](.github/screenshots/new/shelf3.png) |

|                           Multiple selection                           |                       Shelf actions                       |
| :--------------------------------------------------------------------: | :-------------------------------------------------------: |
| ![Selected books and bulk actions](.github/screenshots/new/shelf4.png) | ![Shelf context menu](.github/screenshots/new/shelf5.png) |

</details>

<details>
<summary>Table of contents and highlights</summary>

|                               Table of contents                                |                               Text highlighting                                |
| :----------------------------------------------------------------------------: | :----------------------------------------------------------------------------: |
| ![Reader with the table of contents open](.github/screenshots/new/reader3.png) | ![Highlight color menu for selected text](.github/screenshots/new/reader4.png) |

</details>

<details>
<summary>Dictionary settings</summary>

![Dictionary management and lookup settings](.github/screenshots/new/settings.png)

</details>

<details>
<summary>Sasayaki audiobooks</summary>

![Sasayaki audiobook player with synchronized text highlighting and playback controls](.github/screenshots/new/reader2.png)

</details>

## Development

### Prerequisites

- [Rust](https://rustup.rs/) 1.88+
- [Node.js](https://nodejs.org/) 22.12+
- [pnpm](https://pnpm.io/)
- [CMake](https://cmake.org/) 3.24+
- A C++23 compiler
  - macOS: Xcode Command Line Tools
  - Windows: Visual Studio with _Desktop development with C++ workload_ and _C++ Clang tools for Windows_

### Run

```sh
pnpm install
pnpm tauri dev
```

### Build

Build release bundles without signing keys:

```sh
pnpm tauri build --no-sign --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

To enable Google Drive sync, set `HOSHI_GOOGLE_CLIENT_ID` and `HOSHI_GOOGLE_CLIENT_SECRET` from your own Google Cloud project before building.

## Libraries

| Name                                                            | License          |
| :-------------------------------------------------------------- | :--------------- |
| [hoshidicts-rs](https://github.com/Manhhao/hoshidicts-rs)       | GPL-3.0          |
| [Tauri](https://github.com/tauri-apps/tauri)                    | Apache-2.0 / MIT |
| [Svelte](https://github.com/sveltejs/svelte)                    | MIT              |
| [rbook](https://github.com/DevinSterling/rbook)                 | Apache-2.0       |
| [mp3lame-encoder](https://github.com/DoumanAsh/mp3lame-encoder) | LGPL-3.0         |
| [opus](https://github.com/SpaceManiac/opus-rs)                  | MIT / Apache-2.0 |
| [ogg](https://github.com/RustAudio/ogg)                         | BSD-3-Clause     |
| [rubato](https://github.com/HEnquist/rubato)                    | MIT / Apache-2.0 |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)     | MIT              |
| [Bits UI](https://github.com/huntabyte/bits-ui)                 | MIT              |
| [Lucide](https://github.com/lucide-icons/lucide)                | ISC              |

## Attribution

| Name                                                                   | Description                             | License          |
| :--------------------------------------------------------------------- | :-------------------------------------- | :--------------- |
| [Ankiconnect Android](https://github.com/KamWithK/AnkiconnectAndroid)  | Implementation for local audio database | GPL-3.0          |
| [Yomitan](https://github.com/yomidevs/yomitan)                         | Various stuff                           | GPL-3.0-or-later |
| [@i_am_onizame](https://x.com/i_am_onizame/status/2074108413546807451) | Artwork                                 |                  |

## License

Distributed under the GNU General Public License v3.0. See [LICENSE](LICENSE) for more information.

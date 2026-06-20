# BigQuery Release Notes Explorer

A responsive, high-performance web portal built with **Node.js Express** and a custom **Vanilla HTML/CSS/JS frontend** to fetch, parse, and tweet Google Cloud BigQuery release updates.

This explorer proxies Google's RSS feed to bypass CORS limitations, segments multiple updates from a single day into clean, readable cards, and features an integrated Twitter/X share composer with character limit verification.

---

## ✨ Features

- **CORS-Free Proxy**: Fetches Google Cloud's RSS feed on the backend to avoid browser security policy restrictions.
- **Smart Update Segmentation**: Parses and splits complex entries (e.g. days containing both a "Feature" and an "Announcement") into separate interactive cards.
- **Premium Dark-Blue Aesthetics**: Responsive layouts, custom fonts, glassmorphism cards, and glowing category indicator borders.
- **Dynamic Search & Filtering**: Instant search capabilities and category selectors (Features, Announcements, Deprecations, Bug Fixes).
- **Embedded X/Twitter Composer**: Select cards and pop open a share panel that checks the 280-character limit, tracks changes, and opens a pre-composed Twitter Web Intent.

---

## 🛠️ Tech Stack

- **Backend**: Node.js, Express
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (custom variables & animations), Vanilla JS (DOM manipulation and XML DOMParser)
- **Icons**: FontAwesome v6

---

## 📂 File Structure

```
bigquery-release-notes/
├── public/                 # Static asset server directory
│   ├── css/
│   │   └── style.css       # Main layout and animation stylesheet
│   ├── js/
│   │   └── app.js          # Main browser app logic (XML Parser, Filters, Modal)
│   └── index.html          # Core structure and HTML templates
├── .gitignore              # Dependency and environment config ignore rules
├── package.json            # Node project configuration and run scripts
├── package-lock.json       # Installed package lock definitions
└── server.js               # Node.js backend entrypoint (Express proxy route)
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher recommended)
- `npm` (normally bundled with Node.js)

### Installation

1. Navigate to the project directory:
   ```bash
   cd bigquery-release-notes
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Running the App

1. Start the Express server:
   ```bash
   npm start
   ```

2. Open your browser and navigate to:
   **[http://localhost:3000](http://localhost:3000)**

---

## ⚙️ Architecture and Data Flow

1. **User Action**: The client triggers a request on load or when clicking **Refresh**.
2. **Server Proxy**: The Express server catches `GET /api/release-notes` and executes an HTTPS request to Google's RSS feed.
3. **XML Response**: The XML data payload returns to the browser.
4. **DOM Parsing**: The frontend uses `DOMParser()` to transform the XML, walks through the content, and groups sibling nodes under their respective `<h3>` category headings.
5. **UI Update**: Sub-update cards are rendered into a responsive CSS grid, enabling filtering, live searching, and selecting.
6. **Social Share**: Clicking "Tweet This" opens the preview composer, formats the text, limits the snippet dynamically, and routes to X's Web Intent page.

---

## 📄 License

This project is licensed under the ISC License.

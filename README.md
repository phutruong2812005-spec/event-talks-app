# BigQuery Release Notes Hub

A modern, responsive web application built with Python Flask and plain vanilla HTML, JavaScript, and CSS. It fetches the latest Google BigQuery release notes RSS/Atom feed, parses and structures the updates, and allows you to search, filter, and compose customized Tweets to share specific product updates on Twitter/X.

## Features

- **Dynamic Feed Parsing**: Fetches the XML release notes feed from Google Cloud on demand, parses it, and automatically splits each day's entry into individual, selectable update items (Features, Changes, Issues, Deprecations, etc.).
- **Live Statistics**: Displays real-time counts of Features, Issues, and Changes found in the feed.
- **Search & Filters**: Instantly search updates by keywords, filter by update type (e.g. Features, Issues), or click on any statistic card to filter quickly.
- **Interactive Tweet Composer**: Click on any update card to draft a customized, pre-composed Tweet. Features an animated SVG character counter (Twitter's 280-char limit) that warning-indicates when you go over.
- **Interactive UI**: Dark mode dashboard, glassmorphism components, custom scrollbar, loading skeleton loaders, and slide-in toast notifications.

## Technologies Used

- **Backend**: Python 3, Flask, Requests, Feedparser, BeautifulSoup4 (for XML parsing and tag separation)
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom properties, grid, flexbox, keyframes, gradients), Vanilla JavaScript (ES6, async/fetch, DOM manipulations)
- **Icons**: Font Awesome (CDN)
- **Typography**: Google Fonts (Inter, Outfit)

## Installation & Setup

1. **Create and Activate Virtual Environment**:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate      # Windows
   source .venv/bin/activate   # macOS/Linux
   ```

2. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the Application**:
   ```bash
   python app.py
   ```
   The application will start on `http://127.0.0.1:5000/`.

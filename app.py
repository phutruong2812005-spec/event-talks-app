import requests
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_updates_from_html(html_content):
    """
    Parses a single feed entry's HTML summary to split it by <h3> elements,
    returning a list of individual update blocks.
    """
    if not html_content:
        return []
        
    soup = BeautifulSoup(html_content, "html.parser")
    updates = []
    
    current_type = "Update"
    current_elements = []
    
    # Iterate through direct children of the summary
    for element in soup.contents:
        if getattr(element, "name", None) == "h3":
            # If we already gathered elements for a previous h3 block, package it
            if current_elements:
                html_str = "".join(str(el) for el in current_elements).strip()
                # Clean up the text content for the tweet composer
                text_str = BeautifulSoup(html_str, "html.parser").get_text().strip()
                updates.append({
                    "type": current_type,
                    "html": html_str,
                    "text": text_str
                })
                current_elements = []
            current_type = element.get_text().strip()
        else:
            current_elements.append(element)
            
    # Package the final update block
    if current_elements:
        html_str = "".join(str(el) for el in current_elements).strip()
        text_str = BeautifulSoup(html_str, "html.parser").get_text().strip()
        updates.append({
            "type": current_type,
            "html": html_str,
            "text": text_str
        })
        
    return updates

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    try:
        # Fetch the feed
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        
        # Parse XML feed
        feed_data = feedparser.parse(response.content)
        
        if not feed_data.entries:
            return jsonify({
                "status": "error",
                "message": "No release notes entries found in the feed."
            }), 404
            
        parsed_entries = []
        for entry in feed_data.entries:
            # Entry summary holds the HTML content
            summary_html = entry.get("summary", "") or entry.get("content", [{}])[0].get("value", "")
            individual_updates = parse_updates_from_html(summary_html)
            
            parsed_entries.append({
                "id": entry.get("id", entry.get("link", "")),
                "date": entry.get("title", "Unknown Date"),
                "link": entry.get("link", ""),
                "updated": entry.get("updated", ""),
                "updates": individual_updates
            })
            
        return jsonify({
            "status": "success",
            "feed_title": feed_data.feed.get("title", "BigQuery Release Notes"),
            "entries": parsed_entries
        })
        
    except requests.exceptions.RequestException as e:
        return jsonify({
            "status": "error",
            "message": f"Failed to fetch release notes: {str(e)}"
        }), 500
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": f"An unexpected error occurred: {str(e)}"
        }), 500

if __name__ == "__main__":
    app.run(debug=True, port=5000)

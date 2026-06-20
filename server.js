const express = require('express');
const https = require('https');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// Proxy endpoint to fetch BigQuery release notes XML
app.get('/api/release-notes', (req, res) => {
  const feedUrl = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml';
  
  const requestOptions = {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BigQueryReleaseNotesExplorer/1.0'
    }
  };

  https.get(feedUrl, requestOptions, (response) => {
    let data = '';

    // Collect response chunks
    response.on('data', (chunk) => {
      data += chunk;
    });

    // Send complete XML data back to client
    response.on('end', () => {
      if (response.statusCode === 200) {
        res.setHeader('Content-Type', 'application/xml');
        res.send(data);
      } else {
        res.status(response.statusCode).json({
          error: `Failed to fetch feed. Status code: ${response.statusCode}`
        });
      }
    });

  }).on('error', (err) => {
    res.status(500).json({
      error: `Internal server error fetching feed: ${err.message}`
    });
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});

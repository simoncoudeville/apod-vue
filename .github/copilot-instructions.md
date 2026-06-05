# Copilot Instructions for NASA APOD Vue.js Project

<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

This is a Vue.js project for displaying NASA's Astronomy Picture of the Day (APOD) API.

## Project Guidelines:
- Use vanilla CSS only (no CSS frameworks)
- Use the provided style.css file as a starting point for styling
- Use index.html as a starting point for the HTML structure
- Don't do design work, focus on functionality
- Focus on displaying images and browsing by date
- API endpoint: https://api.nasa.gov/planetary/apod
- Use the latest version of Vue.js

## API Key Security:
- **NEVER** commit API keys directly in source code
- Use environment variables: `VITE_NASA_API_KEY` in `.env` file
- The `.env` file should be in `.gitignore` to prevent committing
- Use `import.meta.env.VITE_NASA_API_KEY` in Vue components
- Provide fallback: `import.meta.env.VITE_NASA_API_KEY || 'DEMO_KEY'`
- For production, get your own API key from: https://api.nasa.gov/

## Development API Key:
- Current development key: `OG55XHaSSlxcOM4q3CAl5vrprDSfDpTqlbfwzeNj`
- This should only be used in `.env` file, not in source codeuctions for NASA APOD Vue.js Project

<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

This is a Vue.js project for displaying NASA's Astronomy Picture of the Day (APOD) API.

## Project Guidelines:
- Use vanilla CSS only (no CSS frameworks)
- Use the provided style.css file as a starting point for styling
- Use index.html as a starting point for the HTML structure
- Don't do design work, focus on functionality
- Focus on displaying images and browsing by date
- API endpoint: https://api.nasa.gov/planetary/apod
- Use the provided API key for development: `OG55XHaSSlxcOM4q3CAl5vrprDSfDpTqlbfwzeNj`
- Use the latest version of Vue.js

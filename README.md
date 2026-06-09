# AI Fact Checker Chrome Extension

An intelligent Chrome extension that uses Google's Gemini 2.5 Flash AI to fact-check claims and combat misinformation in real-time. Now with voice chat capabilities.

## Features

- **Voice Chat**: Talk to the AI and get spoken responses about webpage content
- **AI-Powered Fact Checking**: Uses Google Gemini 2.5 Flash for accurate, real-time verification
- **Credibility Scoring**: Returns detailed credibility levels:
  - Verified: Completely accurate and well-documented
  - False: Completely false or fabricated
  - Misleading: Contains truth but presented deceptively
  - Partially True: Some accurate elements with significant inaccuracies
  - Partially False: Some inaccuracies with accurate elements
  - Unverified: Insufficient reliable information
- **Confidence Levels**: AI confidence percentage (0-100%)
- **Source Citations**: Links to reliable sources when available
- **Detailed Analysis**: In-depth reasoning for each assessment
- **Quick & Deep Check**: Two analysis modes for different needs
- **Knowledge Graphs**: Visualize fact-check history and relationships in interactive 3D graphs
- **Shareable Results**: Share fact-checks and knowledge graphs via links, QR codes, or social media
- **Multiple Export Formats**: Export as Markdown, JSON, text cards, or print-ready reports
- **Social Media Integration**: Share directly to Twitter, LinkedIn, and WhatsApp
- **Fact-Check History**: Track all your verified claims with timestamps and details
- **Google Cloud Speech**: Speech-to-Text and Text-to-Speech integration
- **Context-Aware**: Voice chat understands the current webpage content

## Setup Instructions

### 1. Get Your API Keys

#### Gemini API Key (Required)
1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Get API Key" and create or select a project
4. Copy your API key

#### Google Cloud API Key (Required for Voice Features)
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Enable these APIs:
   - [Cloud Speech-to-Text API](https://console.cloud.google.com/apis/library/speech.googleapis.com)
   - [Cloud Text-to-Speech API](https://console.cloud.google.com/apis/library/texttospeech.googleapis.com)
3. Create API credentials
4. Copy your API key

#### Perplexity API Key (Optional - Fallback)
1. Visit [Perplexity AI](https://www.perplexity.ai/settings/api)
2. Sign up and generate an API key

### 2. Configure the Extension

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Add your API keys:
   ```
   VITE_GEMINI_API_KEY=your_gemini_key_here
   VITE_GCP_API_KEY=your_gcp_key_here
   VITE_PERPLEXITY_API_KEY=your_perplexity_key_here  # Optional
   ```

### 3. Build and Install the Extension

```bash
npm install
npm run build
```

### 4. Load in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select the `build` folder from this project
5. The extension icon should appear in your toolbar

## Usage Guide

### Voice Chat (New)

1. Click the extension icon
2. Click **"Voice Chat with AI"** button
3. Grant microphone permissions when prompted
4. Press and hold the microphone to talk (release to process). Clicking toggles start/stop as well.
5. The UI shows Listening, Thinking, and Speaking states. Only the assistant’s response is shown (your transcript is not displayed).
6. Ask questions like:
   - "Is the information about [topic] on this page true?"
   - "Tell me more about the claims in this article"
   - "Fact-check the statistics mentioned here"
7. Click the microphone again to stop and get a spoken response

For detailed setup instructions, see [VOICE_CHAT_SETUP.md](./VOICE_CHAT_SETUP.md)

### Basic Fact-Checking

1. Click the extension icon in your Chrome toolbar
2. Paste or type any claim, news headline, or information
3. Choose your analysis type:
  - Deep Check: Comprehensive analysis with detailed reasoning
  - Quick Check: Faster analysis for urgent verification
4. Review the results:
   - **Credibility badge** with color coding
   - **Confidence percentage**
   - **Summary** of findings
   - **Detailed analysis** with reasoning
   - **Source links** when available

### Understanding Results

**Color Coding:**

- Green: Verified/True
- Red: False/Fake
- Orange: Misleading
- Yellow: Partially True
- Amber: Partially False
- Gray: Unverified

**Confidence Levels:**

- 80-100%: High confidence (green)
- 60-79%: Medium confidence (yellow)
- 0-59%: Low confidence (red)

### Advanced Features

**Knowledge Graphs:**

- View all your fact-checks in an interactive 3D visualization
- See relationships between similar claims
- Identify patterns in verified vs. false information
- Click nodes to see details
- Access from the History view

**Sharing & Export:**

- Generate shareable links for fact-check results or knowledge graphs
- Create QR codes for mobile sharing
- Export to multiple formats (Markdown, JSON, text)
- Share directly to social media platforms
- Print-friendly reports

For detailed information about sharing features, see [SHARING_FEATURES.md](./SHARING_FEATURES.md).

## Technical Details

### Architecture

- **Frontend**: React + TypeScript + Tailwind CSS
- **Build Tool**: Vite
- **Primary AI**: Google Gemini 2.5 Flash
- **Voice Services**: Google Cloud Speech-to-Text & Text-to-Speech
- **Fallback AI**: Perplexity Sonar (optional)
- **Extension Type**: Popup-based Chrome Extension (Manifest V3)
- **3D Visualization**: Three.js with React Three Fiber

### API Integration

- Google Gemini API for conversational AI and fact-checking
- Google Cloud Speech-to-Text for voice input
- Google Cloud Text-to-Speech for voice output
- Implements structured JSON responses for consistent results
- Context-aware voice chat using page content
- Optimized prompts for fact-checking accuracy

## Troubleshooting

### Common Issues

**"API key not found" error:**

- Ensure your `.env` file contains the correct API keys
- Gemini key should start with `AIza`
- Rebuild the extension after updating the keys: `npm run build`

**Voice chat not working:**

- Grant microphone permissions in Chrome
- Check that Speech APIs are enabled in Google Cloud Console
- Verify GCP API key has access to Speech-to-Text and Text-to-Speech APIs
- Try speaking louder or closer to the microphone

**"No speech detected":**

- Check microphone settings in browser
- Test microphone in other apps
- Ensure background noise is minimal
- Try recording for at least 2-3 seconds

**Extension not loading:**

- Check Chrome's extension page for error messages
- Ensure all files are in the `build` directory
- Try disabling and re-enabling the extension
- Clear browser cache and reload

## Privacy & Ethics

- **No Data Collection**: Claims are sent only to Google AI services for analysis
- **Local Storage Only**: History is stored locally in your browser
- **Voice Data**: Audio is processed by Google Cloud Speech services
- **No Third-Party Tracking**: No analytics or tracking
- **Source Transparency**: AI provides reasoning and sources when possible
- **Bias Awareness**: Results should be considered alongside human judgment
- **API Keys**: Your API keys are stored locally and never shared

## Cost Considerations

- **Gemini API**: Free tier with 60 requests per minute
- **GCP Speech-to-Text**: 60 minutes free per month
- **GCP Text-to-Speech**: 1 million characters free per month
- **Perplexity**: Optional fallback

For most personal users, free tiers are sufficient.

## Disclaimer

This extension is a tool to assist in fact-checking but should not be the sole source for verifying information. Always cross-reference important claims with multiple reliable sources and use critical thinking when evaluating information.

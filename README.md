# RAG Chatbot Widget

A customizable AI chatbot with RAG (Retrieval-Augmented Generation) capabilities, deployable on Netlify.

## Features

- **RAG-Powered**: Upload documents and the chatbot retrieves relevant context for accurate answers
- **Natural Language Config**: Describe bot behavior in plain English
- **Easy Embed**: Single script tag to add to any website
- **Customizable**: Colors, messages, personality - all configurable
- **Admin Dashboard**: Web UI to manage documents and settings

## Quick Deploy to Netlify

### 1. Push to GitHub

```bash
cd rag-chatbot-widget
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/rag-chatbot-widget.git
git push -u origin main
```

### 2. Deploy on Netlify

1. Go to [netlify.com](https://netlify.com) and sign in
2. Click "Add new site" > "Import an existing project"
3. Connect your GitHub repo
4. Netlify auto-detects settings from `netlify.toml`
5. Click "Deploy"

### 3. Set Environment Variables

In Netlify dashboard > Site settings > Environment variables, add:

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | Your Anthropic API key (get from console.anthropic.com) |
| `ADMIN_API_KEY` | A secret key you create to protect admin endpoints |

### 4. Redeploy

Trigger a redeploy after setting environment variables.

## Usage

### Admin Dashboard

Visit `https://your-site.netlify.app/admin` to:

1. **Configure Bot**: Set name, colors, welcome message
2. **Set Behavior**: Describe how the bot should respond in natural language
3. **Upload Documents**: Add knowledge base content (text/documents)
4. **Test**: Try the chatbot before embedding

### Embed on Your Website

Add this script before `</body>`:

```html
<script src="https://your-site.netlify.app/widget.js" data-bot-id="default"></script>
```

#### Customization Options

```html
<script
  src="https://your-site.netlify.app/widget.js"
  data-bot-id="default"
  data-position="left"
  data-offset="30"
></script>
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/chat` | POST | Send message, get AI response |
| `/api/documents` | GET | List documents |
| `/api/documents` | POST | Upload document (auth required) |
| `/api/documents` | DELETE | Remove document (auth required) |
| `/api/config` | GET | Get bot config (public) |
| `/api/config` | PUT | Update config (auth required) |
| `/api/config` | POST | Generate system prompt from description |

## Local Development

```bash
# Install dependencies
npm install

# Install Netlify CLI globally
npm install -g netlify-cli

# Link to your Netlify site
netlify link

# Run locally
netlify dev
```

Visit `http://localhost:8888`

## How RAG Works

1. Documents are chunked into ~500 character pieces with overlap
2. When a user sends a message, keywords are extracted
3. Chunks are scored by keyword relevance
4. Top matching chunks are injected as context
5. Claude generates a response using the context

## Project Structure

```
rag-chatbot-widget/
├── netlify/
│   └── functions/
│       ├── chat.ts        # Chat API with RAG
│       ├── documents.ts   # Document CRUD
│       └── config.ts      # Bot configuration
├── src/
│   ├── admin/
│   │   └── index.html     # Admin dashboard
│   └── widget/
│       └── widget.js      # Embeddable widget
├── public/
│   ├── index.html         # Landing page
│   └── widget.js          # Built widget
├── netlify.toml           # Netlify config
└── package.json
```

## License

MIT

# Whisper UI Setup Guide

A modern TypeScript + Tailwind UI for OpenAI Whisper with Supabase integration.

## Features

- 🎤 Audio transcription with drag & drop
- ✨ Automatic text formatting
- 💾 Save transcriptions with custom names
- 📊 Dashboard to view all saved transcriptions
- 🗄️ Supabase database integration
- 📋 Copy to clipboard
- 🗑️ Delete transcriptions
- 🎨 Beautiful UI with Tailwind CSS

## Setup Instructions

### 1. Install Python Dependencies

```bash
pip install -r requirements-ui.txt
```

### 2. Install Node Dependencies and Compile TypeScript

```bash
npm install
npm run build
```

### 3. Setup Supabase

#### Option A: Use Supabase Cloud (Recommended)

1. Go to [https://supabase.com](https://supabase.com) and create a new project
2. Once created, go to Project Settings > API
3. Copy your project URL and anon/public key

#### Option B: Use Local Supabase

```bash
# Start local Supabase
supabase start

# Apply migrations
supabase db push
```

### 4. Configure Supabase Credentials

Open `app.ts` and update lines 32-33 with your Supabase credentials:

```typescript
private supabaseUrl: string = 'YOUR_SUPABASE_URL';
private supabaseKey: string = 'YOUR_SUPABASE_ANON_KEY';
```

Then recompile:

```bash
npm run build
```

### 5. Run the Database Migration

If using Supabase Cloud:
1. Go to your Supabase project dashboard
2. Navigate to SQL Editor
3. Copy the contents of `supabase/migrations/20250929_create_transcriptions.sql`
4. Paste and run the SQL

If using local Supabase:
```bash
supabase db reset
```

### 6. Start the Server

```bash
python server.py
```

Open http://localhost:5000 in your browser.

## Usage

1. **Transcribe Audio**
   - Click "New Transcription" (active by default)
   - Upload an audio file (drag & drop or click to browse)
   - Select model size, language, and task
   - Click "Transcribe"
   - The text will be automatically formatted for better readability

2. **Save Transcription**
   - After transcription completes, enter a name
   - Click "Save to Dashboard"

3. **View Dashboard**
   - Click "Dashboard" to see all saved transcriptions
   - Click on any transcription to view full details
   - Copy or delete transcriptions from the detail modal

## Text Formatting

The app automatically formats transcribed text:
- Proper punctuation spacing
- Sentence capitalization
- Paragraph breaks for readability
- Whitespace normalization

## Project Structure

```
whisper/
├── index.html           # Main UI
├── app.ts              # TypeScript source
├── app.js              # Compiled JavaScript
├── server.py           # Flask backend
├── supabase/
│   └── migrations/
│       └── 20250929_create_transcriptions.sql  # Database schema
├── requirements-ui.txt  # Python dependencies
├── package.json        # Node dependencies
└── tsconfig.json       # TypeScript config
```

## Troubleshooting

### Supabase Connection Issues
- Verify your URL and anon key are correct
- Check that RLS policies are enabled on the transcriptions table
- Ensure the database migration ran successfully

### TypeScript Compilation
If you make changes to `app.ts`, recompile with:
```bash
npm run build
```

Or watch for changes:
```bash
npm run watch
```

### Model Loading
The first transcription will take longer as the model needs to download and load into memory.
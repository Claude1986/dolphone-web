# App Homepage UI Design

## Overview
The app homepage is organized into three main sections:
1. **Tools** - Voice memo utilities (separate from AI personas)
2. **Personas by Category** - AI characters for conversation practice
3. **Albums** - Curated learning collections

## Layout Structure

```
┌─────────────────────────────────────────┐
│  Header: Welcome + Token Balance        │
├─────────────────────────────────────────┤
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 🛠️ Tools                        │    │
│  ├─────────────────────────────────┤    │
│  │ ┌─────────┐  ┌─────────┐        │    │
│  │ │ 📝      │  │ 📋      │        │    │
│  │ │ Voice   │  │ Quick   │        │    │
│  │ │ Memo    │  │ Note    │        │    │
│  │ └─────────┘  └─────────┘        │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 💬 Explore Personas    Show All │    │
│  ├─────────────────────────────────┤    │
│  │ Category 1 (e.g. Language)      │    │
│  │ ┌────┐┌────┐┌────┐┌────┐→      │    │
│  │ │ 🇺🇸 ││ 🇯🇵 ││ 🇰🇷 ││ 🇫🇷 │       │    │
│  │ └────┘└────┘└────┘└────┘        │    │
│  │                                  │    │
│  │ Category 2 (e.g. Interview)     │    │
│  │ ┌────┐┌────┐┌────┐┌────┐→      │    │
│  │ │ 👔 ││ 💼 ││ 📊 ││ 🎯 │       │    │
│  │ └────┘└────┘└────┘└────┘        │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ┌─────────────────────────────────┐    │
│  │ 📚 Learning Albums     Show All │    │
│  ├─────────────────────────────────┤    │
│  │ ┌──────────┐┌──────────┐        │    │
│  │ │ [Cover]  ││ [Cover]  │        │    │
│  │ │ Album 1  ││ Album 2  │→       │    │
│  │ │ 5 lessons││ 8 lessons│        │    │
│  │ └──────────┘└──────────┘        │    │
│  └─────────────────────────────────┘    │
│                                         │
└─────────────────────────────────────────┘
```

## Detailed Component Specs

### 1. Tools Section
- **Background**: Light gradient or subtle card background
- **Layout**: Horizontal scroll or 2-column grid
- **Tools Cards**:
  - Icon (large, centered)
  - Title
  - Short description
  - Tap to start conversation with tool persona

**Voice Memo Tools:**
1. **Voice Memo** (语音备忘录)
   - ID: `a743776e-911e-4102-8a81-8d8461f027af`
   - Icon: 📝 or microphone+note
   - Description: "Speak your thoughts, get organized notes"

2. **Quick Note** (快速记录)
   - ID: `fff30112-a4eb-428a-91d3-bc16bbb4e979`
   - Icon: 📋 or list
   - Description: "Capture ideas quickly with voice"

### 2. Categories Section
- **Header**: Section title + "Show All" link
- **Category Layout**: Vertical stack
- **Each Category**:
  - Category name with icon
  - Horizontal scrolling persona cards
  - Card style: Same as homepage (frosted glass)

### 3. Albums Section
- **Header**: Section title + "Show All" link
- **Layout**: Horizontal scroll or 2-column grid
- **Album Cards**:
  - Cover image (4:3 aspect ratio)
  - Frosted glass bottom
  - Title, lesson count, favorites

## Color Scheme
- Tools: Blue/Purple gradient background
- Categories: White/Gray background
- Albums: White background with shadows

## Interactions
- Tools: Tap → Start conversation with tool persona
- Personas: Tap → Start conversation
- Albums: Tap → Open album detail page

## i18n Keys Needed
```json
{
  "appHome": {
    "tools": "Tools",
    "toolsSubtitle": "Quick utilities powered by AI",
    "voiceMemo": "Voice Memo",
    "voiceMemoDesc": "Speak your thoughts, get organized notes",
    "quickNote": "Quick Note",
    "quickNoteDesc": "Capture ideas quickly with voice",
    "explorePersonas": "Explore Personas",
    "learningAlbums": "Learning Albums"
  }
}
```

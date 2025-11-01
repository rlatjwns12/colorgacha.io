# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
This is a Korean Color Gacha Game - a full-stack web application with a Node.js/Express backend and vanilla JavaScript frontend. Players collect colored items through a gacha system, with rarity-based mechanics and color fusion features.

## Development Commands

### Server Management
```bash
# Quick start (Windows)
start-server.bat

# Manual startup
cd server
npm install
npm run init-db
npm run dev

# Production
npm start
```

### Database Operations
```bash
cd server
npm run init-db  # Initialize/reset database schema
```

## Architecture Overview

### Client-Server Structure
- **Frontend**: Vanilla HTML/CSS/JS with Korean UI (color-gacha.html/css/js)
- **Backend**: Express.js server with SQLite database
- **Real-time**: WebSocket for live game state synchronization
- **Authentication**: JWT-based with bcrypt password hashing

### Key Directories
```
server/
├── database/     # SQLite schema and connection
├── routes/       # API endpoints (/auth, /game, /gacha, /fusion)
├── models/       # Data models
├── middleware/   # Auth and security middleware
├── websocket/    # Real-time game updates
└── server.js     # Main Express app
```

### Game Systems Architecture

#### Gacha System
- 4 pull types with progressive costs (50, 250, 500, 1000 "붓")
- 6 rarity tiers with decreasing drop rates
- Client-side pull animation, server-side RNG validation

#### Fusion System
- Combines 3 same-rarity colors for higher tier
- Success rates decrease with rarity (60% → 10%)
- Uses 3-slot selection system with null placeholders

#### Currency & Inventory
- "붓" (brushes) as primary currency
- Colors generate passive income
- Expandable inventory with upgrade costs

### Database Schema
Uses SQLite with tables for users, game_states, color_definitions, user_inventory, gacha_history, fusion_history, and game_statistics.

### Security Implementation
- Rate limiting: 100 req/15min general, 10 req/15min auth
- Helmet.js security headers
- CORS configuration
- Parameterized SQL queries
- Input validation with express-validator

## Common Development Patterns

### API Response Format
```javascript
// Success
{ success: true, data: {...} }

// Error
{ success: false, error: "Error message" }
```

### WebSocket Messages
```javascript
// Game state update
{ type: 'gameStateUpdate', data: gameState }

// Real-time notifications
{ type: 'notification', message: 'text', type: 'success|error|warning' }
```

### Color System
Colors are defined with hex values, rarity levels, and income rates. The fusion system uses selectedMaterials array with null placeholders for empty slots.

### Authentication Flow
- POST /api/auth/register or /api/auth/login
- Receive JWT token
- Include in Authorization header: "Bearer {token}"
- WebSocket authentication via token query parameter

## Important Implementation Notes

### Fusion System Quirks
- Uses `[null, null, null]` array for material slots instead of empty array
- ID comparison uses `String(id1) === String(id2)` for type safety
- Material removal sets slot to null rather than splicing array

### Game State Management
- Client maintains local state with server sync
- Auto-save triggers on state changes
- Guest mode available without authentication

### Korean Localization
All UI text is in Korean. When modifying interface elements, maintain Korean text consistency.

## Server Configuration
- Default port: 3000 (configurable via PORT env var)
- SQLite database: `server/database/game.db`
- Static file serving from project root
- CORS enabled for development

## Testing the Game
1. Run server with `start-server.bat` or `npm run dev`
2. Open `color-gacha.html` in browser
3. Game includes both guest mode and full account system
4. Test gacha pulls, fusion, inventory management, and real-time features
![reposi-story](https://capsule-render.vercel.app/api?type=waving&color=2236c9&height=200&section=header&text=reposi-story&fontColor=ffffff)

![Stars](https://img.shields.io/github/stars/danieltheparasite/reposi-story?style=for-the-badge) ![Forks](https://img.shields.io/github/forks/danieltheparasite/reposi-story?style=for-the-badge) ![Issues](https://img.shields.io/github/issues/danieltheparasite/reposi-story?style=for-the-badge) ![License](https://img.shields.io/github/license/danieltheparasite/reposi-story?style=for-the-badge) ![Last commit](https://img.shields.io/github/last-commit/danieltheparasite/reposi-story?style=for-the-badge)

# reposi-story

## Contents

- [About](#about)
- [Features](#features)
- [Demo](#demo)
- [How it works](#how-it-works)
- [Built with](#built-with)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Run](#run)
- [Tests](#tests)
- [Usage](#usage)
- [API endpoints](#api-endpoints)
- [Bug reports](#bug-reports)
- [Contributing](#contributing)
- [Author and contact](#author-and-contact)

## About

Github repository readme poet

## Features

_TODO: list the main features._

## Demo

![Terminal demo](demo.svg)

<img src="https://media2.giphy.com/media/v1.Y2lkPTU5NThjZjE3OHI5N2d4dmh5ZTZ0MmdzOTI4ZjJkcGhqeWcxZ3lwd3h2dzByYWp0dyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/r7QctXQNijqiGvwiwn/200.gif" alt="GIF" width="300">

## How it works

Start reading at `server.js`.

**Core modules**

- `lib/scan.js`, imported by 1 file(s)
- `api/analyze.js`, imported by 1 file(s)
- `api/gifs.js`, imported by 1 file(s)

```mermaid
flowchart LR
  n0["api/analyze.js"] --> n2["lib/scan.js"]
  n1["server.js"] --> n0["api/analyze.js"]
  n1["server.js"] --> n3["api/gifs.js"]
```

## Built with

`HTML` `JavaScript`

## Project structure

```text
api/  2 files
lib/  1 files
public/  1 files
test/  1 files
```

## Prerequisites

- Node.js 24.x
- npm

## Installation

```bash
git clone https://github.com/danieltheparasite/reposi-story.git
cd reposi-story
npm install
```

## Configuration

Set these environment variables:

- `ALLOW_PRIVATE`
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `GIPHY_API_KEY`
- `GITHUB_TOKEN`
- `PORT`

## Run

```bash
npm run dev
```

## Tests

```bash
npm test
```

## Usage

Start the project:

```bash
npm run dev
```

## API endpoints

| Method | Route | Defined in |
|---|---|---|
| ANY | `/api/analyze` | `api/analyze.js` |
| ANY | `/api/gifs` | `api/gifs.js` |

## Bug reports

Found a bug? [Open an issue](https://github.com/danieltheparasite/reposi-story/issues) with steps to reproduce, expected result and actual result.

## Contributing

1. Fork the repository
2. Create a branch: `git checkout -b feature/my-change`
3. Commit and push your changes
4. Open a pull request

## Author and contact

danieltheparasite  
[GitHub](https://github.com/danieltheparasite)

# Gmail to Xero Extension - Testing Guide

Complete guide for testing the Chrome Extension functionality.

## Quick Start

1. **Build**: `npm run build`
2. **Load**: Chrome → `chrome://extensions/` → Load `dist` folder
3. **Test**: Open Gmail → Click extension icon

## Detailed Testing Steps

See the full testing guide in the artifacts for comprehensive test cases and troubleshooting.

## Key Features to Test

- ✅ Side Panel opening
- ✅ Bill extraction with LLM
- ✅ Confidence scoring
- ✅ Smart account code suggestions
- ✅ CSV export
- ✅ Dashboard history
- ✅ Toast notifications

## Common Issues

1. **Icon not working**: Reload extension in `chrome://extensions/`
2. **Extraction fails**: Check API key and network
3. **No history**: Ensure you've saved/exported at least one bill

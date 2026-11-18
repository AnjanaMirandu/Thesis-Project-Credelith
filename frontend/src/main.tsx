import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { SessionProvider } from './lib/session'
import {StudyWorkspaceProvider} from './lib/StudyWorkspace'
import { initializeLanguage } from './lib/i18n'
import './index.css'
import './workspace.css'
import './wallet.css'
import './landing.css'
import './theme.css'
import './brand.css'
import './study-options.css'
import './discovery.css'
import './university-decisions.css'
import './student-tools.css'
const root = document.getElementById('root')
if (!root) throw new Error('Root element not found')
initializeLanguage()
createRoot(root).render(<BrowserRouter><SessionProvider><StudyWorkspaceProvider><App /></StudyWorkspaceProvider></SessionProvider></BrowserRouter>)

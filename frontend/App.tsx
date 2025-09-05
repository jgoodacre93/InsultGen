import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Toaster } from './components/ui/toaster';
import { GeneratorPage } from './pages/GeneratorPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { BattlePage } from './pages/BattlePage';
import { MetricsPage } from './pages/MetricsPage';
import { Button } from './components/ui/button';
import { Heart, Swords, Zap, Github, BarChart3 } from 'lucide-react';

function Navigation() {
  const location = useLocation();
  
  const isActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <nav className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <Zap className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold text-foreground">InsultGen</span>
          </Link>
          
          <div className="flex items-center space-x-1">
            <Button
              variant={isActive('/') ? 'default' : 'ghost'}
              size="sm"
              asChild
            >
              <Link to="/">
                <Zap className="h-4 w-4 mr-2" />
                Generator
              </Link>
            </Button>
            
            <Button
              variant={isActive('/favorites') ? 'default' : 'ghost'}
              size="sm"
              asChild
            >
              <Link to="/favorites">
                <Heart className="h-4 w-4 mr-2" />
                Favorites
              </Link>
            </Button>
            
            <Button
              variant={isActive('/battle') ? 'default' : 'ghost'}
              size="sm"
              asChild
            >
              <Link to="/battle">
                <Swords className="h-4 w-4 mr-2" />
                Battle
              </Link>
            </Button>

            <Button
              variant={isActive('/metrics') ? 'default' : 'ghost'}
              size="sm"
              asChild
            >
              <Link to="/metrics">
                <BarChart3 className="h-4 w-4 mr-2" />
                Metrics
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 mt-12">
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <p>© 2024 InsultGen. All roasts reserved.</p>
          <div className="flex items-center space-x-4">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-1 hover:text-foreground transition-colors"
            >
              <Github className="h-4 w-4" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  const [userSession, setUserSession] = useState<string>('');

  useEffect(() => {
    // Generate or retrieve user session ID
    let sessionId = localStorage.getItem('insult-gen-session');
    if (!sessionId) {
      sessionId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('insult-gen-session', sessionId);
    }
    setUserSession(sessionId);
  }, []);

  if (!userSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Zap className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Router>
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          <Routes>
            <Route path="/" element={<GeneratorPage userSession={userSession} />} />
            <Route path="/favorites" element={<FavoritesPage userSession={userSession} />} />
            <Route path="/battle" element={<BattlePage userSession={userSession} />} />
            <Route path="/metrics" element={<MetricsPage />} />
          </Routes>
        </main>
        <Footer />
        <Toaster />
      </Router>
    </div>
  );
}

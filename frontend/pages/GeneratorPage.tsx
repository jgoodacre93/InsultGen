import React, { useState } from 'react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { useToast } from '../components/ui/use-toast';
import { InsultCard } from '../components/InsultCard';
import { Shuffle, Wand2, Loader2 } from 'lucide-react';
import backend from '~backend/client';
import type { Insult, InsultTone } from '~backend/insult/types';

interface GeneratorPageProps {
  userSession: string;
}

export function GeneratorPage({ userSession }: GeneratorPageProps) {
  const [currentInsult, setCurrentInsult] = useState<Insult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTone, setSelectedTone] = useState<InsultTone>('witty');
  const [customTarget, setCustomTarget] = useState('');
  const [customTopic, setCustomTopic] = useState('');
  const { toast } = useToast();

  const handleRandomInsult = async () => {
    setIsLoading(true);
    try {
      const response = await backend.insult.random({
        tone: selectedTone,
      });
      setCurrentInsult(response.insult);
    } catch (error) {
      console.error('Failed to fetch random insult:', error);
      toast({
        title: "Error",
        description: "Failed to fetch a random insult. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateCustom = async () => {
    setIsLoading(true);
    try {
      const response = await backend.insult.generate({
        target: customTarget || undefined,
        tone: selectedTone,
        topic: customTopic || undefined,
      });
      setCurrentInsult(response.insult);
      setCustomTarget('');
      setCustomTopic('');
    } catch (error) {
      console.error('Failed to generate custom insult:', error);
      toast({
        title: "Error",
        description: "Failed to generate a custom insult. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFavorite = async (insult: Insult) => {
    try {
      await backend.insult.addFavorite({
        insultId: insult.id,
        userSession,
      });
      toast({
        title: "Added to Favorites",
        description: "This insult has been saved to your favorites.",
      });
    } catch (error) {
      console.error('Failed to add favorite:', error);
      toast({
        title: "Error",
        description: "Failed to add to favorites. It might already be saved.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Hero Section */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">
          Intelligent Insult Generator
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Generate witty, hilarious, and sometimes brutally honest insults. 
          Choose your tone and let the AI craft the perfect roast.
        </p>
      </div>

      {/* Controls */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Random Generator */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Shuffle className="h-5 w-5" />
              <span>Random Insult</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tone-select">Tone</Label>
              <Select value={selectedTone} onValueChange={(value) => setSelectedTone(value as InsultTone)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select tone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="witty">Witty</SelectItem>
                  <SelectItem value="sarcastic">Sarcastic</SelectItem>
                  <SelectItem value="brutal">Brutal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <Button 
              onClick={handleRandomInsult} 
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Shuffle className="h-4 w-4 mr-2" />
                  Get Random Insult
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Custom Generator */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Wand2 className="h-5 w-5" />
              <span>Custom Insult</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="target">Target (optional)</Label>
              <Input
                id="target"
                placeholder="e.g., writes bad code, talks too much"
                value={customTarget}
                onChange={(e) => setCustomTarget(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="topic">Topic (optional)</Label>
              <Input
                id="topic"
                placeholder="e.g., programming, cooking, sports"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
              />
            </div>
            
            <Button 
              onClick={handleGenerateCustom} 
              disabled={isLoading}
              className="w-full"
              variant="secondary"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4 mr-2" />
                  Generate Custom
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Current Insult Display */}
      {currentInsult && (
        <InsultCard 
          insult={currentInsult} 
          onFavorite={handleFavorite}
          showFavoriteButton={true}
        />
      )}

      {/* Getting Started */}
      {!currentInsult && (
        <Card className="border-dashed">
          <CardContent className="text-center py-12">
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center">
                <Wand2 className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Ready to Roast?</h3>
                <p className="text-muted-foreground">
                  Choose a tone and generate your first insult, or get a random one from our collection.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

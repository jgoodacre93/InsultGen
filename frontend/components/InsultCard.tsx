import React from 'react';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Heart, Copy, Check } from 'lucide-react';
import { useToast } from './ui/use-toast';
import type { Insult } from '~backend/insult/types';

interface InsultCardProps {
  insult: Insult;
  onFavorite?: (insult: Insult) => void;
  showFavoriteButton?: boolean;
  favoriteButtonIcon?: React.ReactNode;
  favoriteButtonText?: string;
  favoriteButtonVariant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
}

export function InsultCard({ 
  insult, 
  onFavorite, 
  showFavoriteButton = false,
  favoriteButtonIcon,
  favoriteButtonText,
  favoriteButtonVariant = "outline"
}: InsultCardProps) {
  const [copied, setCopied] = React.useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(insult.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({
        title: "Copied!",
        description: "Insult copied to clipboard.",
      });
    } catch (error) {
      console.error('Failed to copy:', error);
      toast({
        title: "Copy Failed",
        description: "Failed to copy insult to clipboard.",
        variant: "destructive",
      });
    }
  };

  const getToneColor = (tone: string) => {
    switch (tone) {
      case 'witty':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'sarcastic':
        return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      case 'brutal':
        return 'bg-red-500/10 text-red-500 border-red-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  return (
    <Card className="relative overflow-hidden transition-all duration-200 hover:shadow-lg">
      <CardContent className="p-6">
        <div className="space-y-4">
          {/* Insult Content */}
          <div className="text-lg leading-relaxed">
            <blockquote className="italic text-foreground">
              "{insult.content}"
            </blockquote>
          </div>

          {/* Metadata */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Badge 
                variant="outline" 
                className={getToneColor(insult.tone)}
              >
                {insult.tone.charAt(0).toUpperCase() + insult.tone.slice(1)}
              </Badge>
              
              {insult.category && (
                <Badge variant="secondary" className="text-xs">
                  {insult.category.replace('_', ' ')}
                </Badge>
              )}
              
              {insult.isUserGenerated && (
                <Badge variant="outline" className="text-xs bg-green-500/10 text-green-500 border-green-500/20">
                  AI Generated
                </Badge>
              )}
            </div>

            <div className="flex items-center space-x-2">
              {/* Copy Button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="h-8 w-8 p-0"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>

              {/* Favorite Button */}
              {showFavoriteButton && onFavorite && (
                <Button
                  variant={favoriteButtonVariant}
                  size="sm"
                  onClick={() => onFavorite(insult)}
                  className="h-8"
                >
                  {favoriteButtonIcon || <Heart className="h-4 w-4 mr-1" />}
                  <span className="text-xs">
                    {favoriteButtonText || "Favorite"}
                  </span>
                </Button>
              )}
            </div>
          </div>

          {/* Timestamp */}
          <div className="text-xs text-muted-foreground">
            Generated {new Date(insult.createdAt).toLocaleDateString()}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

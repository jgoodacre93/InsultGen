import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { useToast } from '../components/ui/use-toast';
import { InsultCard } from '../components/InsultCard';
import { Heart, Trash2, Loader2 } from 'lucide-react';
import backend from '~backend/client';
import type { FavoriteInsult, Insult } from '~backend/insult/types';

interface FavoritesPageProps {
  userSession: string;
}

export function FavoritesPage({ userSession }: FavoritesPageProps) {
  const [favorites, setFavorites] = useState<(FavoriteInsult & { insult: Insult })[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [removingIds, setRemovingIds] = useState<Set<number>>(new Set());
  const { toast } = useToast();

  const loadFavorites = async () => {
    setIsLoading(true);
    try {
      const response = await backend.insult.listFavorites({
        userSession,
      });
      setFavorites(response.favorites);
    } catch (error) {
      console.error('Failed to load favorites:', error);
      toast({
        title: "Error",
        description: "Failed to load your favorite insults.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveFavorite = async (insult: Insult) => {
    setRemovingIds(prev => new Set(prev).add(insult.id));
    try {
      await backend.insult.removeFavorite({
        insultId: insult.id,
        userSession,
      });
      setFavorites(prev => prev.filter(fav => fav.insultId !== insult.id));
      toast({
        title: "Removed from Favorites",
        description: "This insult has been removed from your favorites.",
      });
    } catch (error) {
      console.error('Failed to remove favorite:', error);
      toast({
        title: "Error",
        description: "Failed to remove from favorites. Please try again.",
        variant: "destructive",
      });
    } finally {
      setRemovingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(insult.id);
        return newSet;
      });
    }
  };

  useEffect(() => {
    loadFavorites();
  }, [userSession]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="text-center py-12">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading your favorite insults...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight flex items-center justify-center space-x-3">
          <Heart className="h-8 w-8 text-red-500" />
          <span>Favorite Insults</span>
        </h1>
        <p className="text-xl text-muted-foreground">
          Your collection of the most savage roasts
        </p>
      </div>

      {/* Favorites List */}
      {favorites.length > 0 ? (
        <div className="space-y-6">
          {favorites.map((favorite) => (
            <div key={favorite.id} className="relative">
              <InsultCard 
                insult={favorite.insult} 
                onFavorite={() => handleRemoveFavorite(favorite.insult)}
                showFavoriteButton={true}
                favoriteButtonIcon={
                  removingIds.has(favorite.insult.id) ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )
                }
                favoriteButtonText={
                  removingIds.has(favorite.insult.id) ? "Removing..." : "Remove"
                }
                favoriteButtonVariant="destructive"
              />
              <div className="absolute top-4 right-4 text-xs text-muted-foreground">
                Saved {new Date(favorite.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Card className="border-dashed">
          <CardContent className="text-center py-12">
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center">
                <Heart className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">No Favorites Yet</h3>
                <p className="text-muted-foreground mb-4">
                  Start generating insults and save your favorites to see them here.
                </p>
                <Button asChild>
                  <a href="/">Generate Insults</a>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

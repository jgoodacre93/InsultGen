import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { useToast } from '../components/ui/use-toast';
import { Swords, Trophy, User, Bot, Crown, Loader2, Play } from 'lucide-react';
import backend from '~backend/client';
import type { BattleSession, BattleRound } from '~backend/insult/types';

interface BattlePageProps {
  userSession: string;
}

export function BattlePage({ userSession }: BattlePageProps) {
  const [battleSession, setBattleSession] = useState<BattleSession | null>(null);
  const [rounds, setRounds] = useState<BattleRound[]>([]);
  const [currentUserInsult, setCurrentUserInsult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const startNewBattle = async () => {
    setIsLoading(true);
    try {
      const response = await backend.insult.startBattle({
        userSession,
      });
      setBattleSession(response.battleSession);
      setRounds([{
        id: 0,
        battleSessionId: response.battleSession.id,
        roundNumber: 1,
        aiInsult: response.aiInsult,
        createdAt: new Date(),
      }]);
      setCurrentUserInsult('');
    } catch (error) {
      console.error('Failed to start battle:', error);
      toast({
        title: "Error",
        description: "Failed to start a new battle. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const submitInsult = async () => {
    if (!battleSession || !currentUserInsult.trim()) return;
    
    setIsSubmitting(true);
    try {
      const response = await backend.insult.submitInsult({
        battleSessionId: battleSession.id,
        userInsult: currentUserInsult,
      });

      // Update battle session scores
      setBattleSession(prev => prev ? {
        ...prev,
        userScore: response.userScore,
        aiScore: response.aiScore,
        roundNumber: prev.roundNumber + 1,
        status: response.battleComplete ? 'completed' : 'active',
      } : null);

      // Update current round with user insult and winner
      setRounds(prev => prev.map(round => 
        round.roundNumber === response.roundNumber
          ? { ...round, userInsult: currentUserInsult, winner: response.winner }
          : round
      ));

      // Add next round if battle continues
      if (!response.battleComplete && response.aiInsult) {
        setRounds(prev => [...prev, {
          id: prev.length,
          battleSessionId: battleSession.id,
          roundNumber: response.roundNumber + 1,
          aiInsult: response.aiInsult,
          createdAt: new Date(),
        }]);
      }

      setCurrentUserInsult('');

      // Show result toast
      if (response.battleComplete) {
        const finalUserScore = response.userScore;
        const finalAiScore = response.aiScore;
        let message = "It's a tie! Great battle!";
        if (finalUserScore > finalAiScore) {
          message = "🎉 You won the battle! Congratulations!";
        } else if (finalAiScore > finalUserScore) {
          message = "🤖 AI wins this round! Better luck next time!";
        }
        
        toast({
          title: "Battle Complete!",
          description: message,
        });
      } else {
        const winnerText = response.winner === 'user' ? 'You win this round!' : 
                          response.winner === 'ai' ? 'AI wins this round!' : 
                          'This round is a tie!';
        toast({
          title: "Round Complete",
          description: winnerText,
        });
      }
    } catch (error) {
      console.error('Failed to submit insult:', error);
      toast({
        title: "Error",
        description: "Failed to submit your insult. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCurrentRound = () => {
    if (!battleSession) return null;
    return rounds.find(round => round.roundNumber === battleSession.roundNumber);
  };

  const getWinnerBadge = (winner?: string) => {
    if (!winner) return null;
    
    const variants = {
      user: 'default' as const,
      ai: 'secondary' as const,
      tie: 'outline' as const,
    };
    
    const labels = {
      user: 'You Win!',
      ai: 'AI Wins!',
      tie: 'Tie',
    };
    
    return (
      <Badge variant={variants[winner as keyof typeof variants]} className="ml-2">
        {labels[winner as keyof typeof labels]}
      </Badge>
    );
  };

  const currentRound = getCurrentRound();
  const isWaitingForUserInsult = currentRound && !currentRound.userInsult;
  const battleComplete = battleSession?.status === 'completed';

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight flex items-center justify-center space-x-3">
          <Swords className="h-8 w-8 text-orange-500" />
          <span>Insult Battle Arena</span>
        </h1>
        <p className="text-xl text-muted-foreground">
          Challenge the AI to an epic roast battle. May the wittiest win!
        </p>
      </div>

      {/* Battle Status */}
      {battleSession && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <Trophy className="h-5 w-5" />
                <span>Battle Score</span>
              </span>
              {battleComplete && (
                <Badge variant="outline" className="flex items-center space-x-1">
                  <Crown className="h-4 w-4" />
                  <span>Battle Complete</span>
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between text-lg font-semibold">
              <div className="flex items-center space-x-2">
                <User className="h-5 w-5" />
                <span>You: {battleSession.userScore}</span>
              </div>
              <div className="text-muted-foreground">Round {battleSession.roundNumber - 1}/5</div>
              <div className="flex items-center space-x-2">
                <Bot className="h-5 w-5" />
                <span>AI: {battleSession.aiScore}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Current Round */}
      {currentRound && (
        <Card>
          <CardHeader>
            <CardTitle>Round {currentRound.roundNumber}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* AI Insult */}
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Bot className="h-4 w-4" />
                <span className="font-semibold">AI says:</span>
              </div>
              <div className="bg-muted p-4 rounded-lg">
                <p className="italic">"{currentRound.aiInsult}"</p>
              </div>
            </div>

            {/* User Insult Input/Display */}
            {isWaitingForUserInsult ? (
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <User className="h-4 w-4" />
                  <span className="font-semibold">Your comeback:</span>
                </div>
                <Textarea
                  placeholder="Type your comeback here... Make it count!"
                  value={currentUserInsult}
                  onChange={(e) => setCurrentUserInsult(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
                <Button 
                  onClick={submitInsult}
                  disabled={!currentUserInsult.trim() || isSubmitting}
                  className="w-full"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Swords className="h-4 w-4 mr-2" />
                      Submit Insult
                    </>
                  )}
                </Button>
              </div>
            ) : currentRound.userInsult && (
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <User className="h-4 w-4" />
                  <span className="font-semibold">You said:</span>
                  {getWinnerBadge(currentRound.winner)}
                </div>
                <div className="bg-primary/10 p-4 rounded-lg">
                  <p className="italic">"{currentRound.userInsult}"</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Battle History */}
      {rounds.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Battle History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {rounds.slice(0, -1).reverse().map((round) => (
                <div key={round.id} className="border rounded-lg p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold">Round {round.roundNumber}</h4>
                    {getWinnerBadge(round.winner)}
                  </div>
                  
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <Bot className="h-4 w-4" />
                        <span className="text-sm font-medium">AI</span>
                      </div>
                      <div className="bg-muted p-3 rounded text-sm">
                        <p className="italic">"{round.aiInsult}"</p>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <User className="h-4 w-4" />
                        <span className="text-sm font-medium">You</span>
                      </div>
                      <div className="bg-primary/10 p-3 rounded text-sm">
                        <p className="italic">"{round.userInsult || 'No response'}"</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Start Battle Button */}
      {!battleSession && (
        <Card className="border-dashed">
          <CardContent className="text-center py-12">
            <div className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center">
                <Swords className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Ready for Battle?</h3>
                <p className="text-muted-foreground mb-4">
                  Challenge the AI to a 5-round insult battle. Who will reign supreme?
                </p>
                <Button 
                  onClick={startNewBattle} 
                  disabled={isLoading}
                  size="lg"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Starting Battle...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-2" />
                      Start New Battle
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* New Battle Button */}
      {battleComplete && (
        <div className="text-center">
          <Button 
            onClick={startNewBattle} 
            disabled={isLoading}
            size="lg"
            variant="outline"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Starting New Battle...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Start New Battle
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

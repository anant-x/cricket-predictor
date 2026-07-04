export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Enums: {
      outcome: "dot" | "single" | "double" | "four" | "six" | "wicket";
      ball_status: "pending" | "open" | "locked" | "scored";
      match_status: "upcoming" | "live" | "completed";
      user_role: "user" | "admin";
    };
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          role: Database["public"]["Enums"]["user_role"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          avatar_url?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
      matches: {
        Row: {
          id: string;
          team_a: string;
          team_b: string;
          tournament_name: string | null;
          status: Database["public"]["Enums"]["match_status"];
          prediction_overs_limit: number;
          active_innings_number: 1 | 2;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          team_a: string;
          team_b: string;
          tournament_name?: string | null;
          status?: Database["public"]["Enums"]["match_status"];
          prediction_overs_limit?: number;
          active_innings_number?: 1 | 2;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["matches"]["Insert"]>;
        Relationships: [];
      };
      innings: {
        Row: {
          id: string;
          match_id: string;
          batting_team: string;
          innings_number: 1 | 2;
        };
        Insert: {
          id?: string;
          match_id: string;
          batting_team: string;
          innings_number: 1 | 2;
        };
        Update: Partial<Database["public"]["Tables"]["innings"]["Insert"]>;
        Relationships: [];
      };
      balls: {
        Row: {
          id: string;
          innings_id: string;
          over_number: number;
          ball_number: number;
          status: Database["public"]["Enums"]["ball_status"];
          actual_outcome: Database["public"]["Enums"]["outcome"] | null;
          opened_at: string | null;
          locked_at: string | null;
          scored_at: string | null;
          updated_at: string;
          scored_by: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["balls"]["Row"]> & {
          innings_id: string;
          over_number: number;
          ball_number: number;
        };
        Update: Partial<Database["public"]["Tables"]["balls"]["Row"]>;
        Relationships: [];
      };
      predictions: {
        Row: {
          id: string;
          ball_id: string;
          user_id: string;
          chosen_outcome: Database["public"]["Enums"]["outcome"];
          is_correct: boolean | null;
          points_awarded: number;
          submitted_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          ball_id: string;
          user_id: string;
          chosen_outcome: Database["public"]["Enums"]["outcome"];
          is_correct?: boolean | null;
          points_awarded?: number;
          submitted_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["predictions"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: {
      match_leaderboard: {
        Row: {
          match_id: string;
          user_id: string;
          display_name: string;
          points: number;
          correct_guesses: number;
          answered_balls: number;
          accuracy: number;
          rank: number;
        };
        Relationships: [];
      };
      global_leaderboard: {
        Row: {
          user_id: string;
          display_name: string;
          total_points: number;
          matches_played: number;
          correct_guesses: number;
          answered_balls: number;
          accuracy: number;
          rank: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      submit_prediction: {
        Args: {
          p_match_id: string;
          p_ball_id: string;
          p_outcome: Database["public"]["Enums"]["outcome"];
        };
        Returns: Json;
      };
      score_ball: {
        Args: {
          p_match_id: string;
          p_innings_id: string;
          p_ball_id: string;
          p_actual_outcome: Database["public"]["Enums"]["outcome"];
        };
        Returns: Json;
      };
    };
  };
};

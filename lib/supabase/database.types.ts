// ⚠️  PLIK GENEROWANY — nie edytuj ręcznie.
// Źródło: `npm run types:db` (supabase gen types typescript).
// Ręczne zmiany zostaną nadpisane i wywala bramkę `npm run types:check` w CI.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          row_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          row_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: number
          ip: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: number
          ip?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: number
          ip?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      deklaracje_obecnosci: {
        Row: {
          created_at: string
          id: string
          notatka: string | null
          powod: string | null
          status: string
          trening_id: number
          updated_at: string
          zawodnik_id: number
          zglaszajacy_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notatka?: string | null
          powod?: string | null
          status: string
          trening_id: number
          updated_at?: string
          zawodnik_id: number
          zglaszajacy_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notatka?: string | null
          powod?: string | null
          status?: string
          trening_id?: number
          updated_at?: string
          zawodnik_id?: number
          zglaszajacy_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deklaracje_obecnosci_trening_id_fkey"
            columns: ["trening_id"]
            isOneToOne: false
            referencedRelation: "treningi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deklaracje_obecnosci_zawodnik_id_fkey"
            columns: ["zawodnik_id"]
            isOneToOne: false
            referencedRelation: "zawodnicy"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_config: {
        Row: {
          singleton: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          singleton?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          singleton?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      demo_metrics_daily: {
        Row: {
          count: number
          day: string
          device: string
          event: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          day: string
          device: string
          event: string
          updated_at?: string
        }
        Update: {
          count?: number
          day?: string
          device?: string
          event?: string
          updated_at?: string
        }
        Relationships: []
      }
      demo_visits: {
        Row: {
          created_at: string | null
          id: string
          referer: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          referer?: string | null
          user_agent?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          referer?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      druzyna_czlonkowie: {
        Row: {
          created_at: string
          druzyna_id: string | null
          email: string | null
          id: string
          rola: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          druzyna_id?: string | null
          email?: string | null
          id?: string
          rola?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          druzyna_id?: string | null
          email?: string | null
          id?: string
          rola?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "druzyna_czlonkowie_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
        ]
      }
      druzyna_zaproszenia: {
        Row: {
          accepted_at: string | null
          created_at: string
          druzyna_id: string
          email: string | null
          expires_at: string
          id: string
          invited_by: string | null
          revoked_at: string | null
          rola: string
          telefon: string | null
          token_hash: string
          zawodnik_id: number | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          druzyna_id: string
          email?: string | null
          expires_at: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          rola?: string
          telefon?: string | null
          token_hash: string
          zawodnik_id?: number | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          druzyna_id?: string
          email?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          rola?: string
          telefon?: string | null
          token_hash?: string
          zawodnik_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "druzyna_zaproszenia_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzyna_zaproszenia_zawodnik_id_fkey"
            columns: ["zawodnik_id"]
            isOneToOne: false
            referencedRelation: "zawodnicy"
            referencedColumns: ["id"]
          },
        ]
      }
      druzyny: {
        Row: {
          created_at: string
          id: string
          kolor: string
          logo_url: string | null
          nazwa: string
          rocznik: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kolor?: string
          logo_url?: string | null
          nazwa: string
          rocznik?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kolor?: string
          logo_url?: string | null
          nazwa?: string
          rocznik?: number | null
          user_id?: string
        }
        Relationships: []
      }
      obecnosc: {
        Row: {
          created_at: string | null
          id: number
          status: string
          trening_id: number
          updated_at: string
          zawodnik_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: never
          status?: string
          trening_id: number
          updated_at?: string
          zawodnik_id: number
        }
        Update: {
          created_at?: string | null
          id?: never
          status?: string
          trening_id?: number
          updated_at?: string
          zawodnik_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obecnosc_trening_id_fkey"
            columns: ["trening_id"]
            isOneToOne: false
            referencedRelation: "treningi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obecnosc_zawodnik_id_fkey"
            columns: ["zawodnik_id"]
            isOneToOne: false
            referencedRelation: "zawodnicy"
            referencedColumns: ["id"]
          },
        ]
      }
      obiekty: {
        Row: {
          adres: string | null
          created_at: string
          czy_domowy: boolean
          druzyna_id: string
          id: string
          maps_url: string | null
          nazwa: string
          notatki: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adres?: string | null
          created_at?: string
          czy_domowy?: boolean
          druzyna_id: string
          id?: string
          maps_url?: string | null
          nazwa: string
          notatki?: string | null
          updated_at?: string
        }
        Update: {
          adres?: string | null
          created_at?: string
          czy_domowy?: boolean
          druzyna_id?: string
          id?: string
          maps_url?: string | null
          nazwa?: string
          notatki?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obiekty_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
        ]
      }
      ogloszenia: {
        Row: {
          autor_id: string
          created_at: string
          druzyna_id: string
          id: string
          tresc: string
          wygasa_at: string | null
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          created_at?: string
          druzyna_id: string
          id?: string
          tresc: string
          wygasa_at?: string | null
        }
        Update: {
          autor_id?: string
          created_at?: string
          druzyna_id?: string
          id?: string
          tresc?: string
          wygasa_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ogloszenia_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
        ]
      }
      okresy_wolne: {
        Row: {
          created_at: string
          do_dnia: string
          druzyna_id: string
          id: string
          nazwa: string
          od: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          do_dnia: string
          druzyna_id: string
          id?: string
          nazwa: string
          od: string
        }
        Update: {
          created_at?: string
          do_dnia?: string
          druzyna_id?: string
          id?: string
          nazwa?: string
          od?: string
        }
        Relationships: [
          {
            foreignKeyName: "okresy_wolne_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
        ]
      }
      panel_odczyty: {
        Row: {
          rodzic_panel_at: string | null
          trener_panel_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          rodzic_panel_at?: string | null
          trener_panel_at?: string | null
          user_id: string
        }
        Update: {
          rodzic_panel_at?: string | null
          trener_panel_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: number
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: number
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: number
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          action: string
          count: number
          identifier: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          action: string
          count?: number
          identifier: string
          window_start?: string
        }
        Update: {
          action?: string
          count?: number
          identifier?: string
          window_start?: string
        }
        Relationships: []
      }
      treningi: {
        Row: {
          created_at: string | null
          cykl_id: string | null
          czas_trwania_min: number | null
          data: string
          druzyna_id: string
          godzina: string
          id: number
          is_home: boolean | null
          miejsce: string | null
          notatki: string | null
          obiekt_id: string | null
          odwolany: boolean
          odwolany_at: string | null
          powod_odwolania: string | null
          przeciwnik: string | null
          przypomnienie_wyslane_at: string | null
          typ: string
          user_id: string | null
          wynik_gosci: number | null
          wynik_gospodarzy: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          cykl_id?: string | null
          czas_trwania_min?: number | null
          data: string
          druzyna_id: string
          godzina: string
          id?: never
          is_home?: boolean | null
          miejsce?: string | null
          notatki?: string | null
          obiekt_id?: string | null
          odwolany?: boolean
          odwolany_at?: string | null
          powod_odwolania?: string | null
          przeciwnik?: string | null
          przypomnienie_wyslane_at?: string | null
          typ?: string
          user_id?: string | null
          wynik_gosci?: number | null
          wynik_gospodarzy?: number | null
        }
        Update: {
          created_at?: string | null
          cykl_id?: string | null
          czas_trwania_min?: number | null
          data?: string
          druzyna_id?: string
          godzina?: string
          id?: never
          is_home?: boolean | null
          miejsce?: string | null
          notatki?: string | null
          obiekt_id?: string | null
          odwolany?: boolean
          odwolany_at?: string | null
          powod_odwolania?: string | null
          przeciwnik?: string | null
          przypomnienie_wyslane_at?: string | null
          typ?: string
          user_id?: string | null
          wynik_gosci?: number | null
          wynik_gospodarzy?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "treningi_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treningi_obiekt_id_fkey"
            columns: ["obiekt_id"]
            isOneToOne: false
            referencedRelation: "obiekty"
            referencedColumns: ["id"]
          },
        ]
      }
      user_consents: {
        Row: {
          accepted_at: string
          created_at: string
          privacy_version: string
          terms_version: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          created_at?: string
          privacy_version: string
          terms_version: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          created_at?: string
          privacy_version?: string
          terms_version?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      zawodnicy: {
        Row: {
          created_at: string | null
          druzyna_id: string
          has_consent: boolean
          id: number
          imie: string
          kontakt_rodzica: string | null
          nazwisko: string
          notatki: string | null
          numer: number | null
          pozycja: string | null
          rocznik: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          druzyna_id: string
          has_consent?: boolean
          id?: never
          imie: string
          kontakt_rodzica?: string | null
          nazwisko: string
          notatki?: string | null
          numer?: number | null
          pozycja?: string | null
          rocznik?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          druzyna_id?: string
          has_consent?: boolean
          id?: never
          imie?: string
          kontakt_rodzica?: string | null
          nazwisko?: string
          notatki?: string | null
          numer?: number | null
          pozycja?: string | null
          rocznik?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zawodnicy_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
        ]
      }
      zawodnik_consents: {
        Row: {
          consent_given_at: string
          consent_holder_email: string | null
          consent_holder_name: string | null
          consent_holder_phone: string | null
          consent_method: string
          consent_notes: string | null
          consent_type: string
          created_at: string
          druzyna_id: string
          id: number
          updated_at: string
          user_id: string
          zawodnik_id: number
        }
        ComputedFields: never
        Insert: {
          consent_given_at?: string
          consent_holder_email?: string | null
          consent_holder_name?: string | null
          consent_holder_phone?: string | null
          consent_method: string
          consent_notes?: string | null
          consent_type: string
          created_at?: string
          druzyna_id: string
          id?: number
          updated_at?: string
          user_id: string
          zawodnik_id: number
        }
        Update: {
          consent_given_at?: string
          consent_holder_email?: string | null
          consent_holder_name?: string | null
          consent_holder_phone?: string | null
          consent_method?: string
          consent_notes?: string | null
          consent_type?: string
          created_at?: string
          druzyna_id?: string
          id?: number
          updated_at?: string
          user_id?: string
          zawodnik_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "zawodnik_consents_druzyna_id_fkey"
            columns: ["druzyna_id"]
            isOneToOne: false
            referencedRelation: "druzyny"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zawodnik_consents_zawodnik_id_fkey"
            columns: ["zawodnik_id"]
            isOneToOne: false
            referencedRelation: "zawodnicy"
            referencedColumns: ["id"]
          },
        ]
      }
      zawodnik_opiekunowie: {
        Row: {
          created_at: string
          id: string
          user_id: string
          zawodnik_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
          zawodnik_id: number
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          zawodnik_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "zawodnik_opiekunowie_zawodnik_id_fkey"
            columns: ["zawodnik_id"]
            isOneToOne: false
            referencedRelation: "zawodnicy"
            referencedColumns: ["id"]
          },
        ]
      }
      zgloszenia: {
        Row: {
          created_at: string | null
          id: number
          opis: string
          page_url: string | null
          status: string | null
          temat: string
          typ: string
          user_agent: string | null
          user_email: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          opis: string
          page_url?: string | null
          status?: string | null
          temat: string
          typ: string
          user_agent?: string | null
          user_email: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          opis?: string
          page_url?: string | null
          status?: string | null
          temat?: string
          typ?: string
          user_agent?: string | null
          user_email?: string
          user_id?: string | null
        }
        Relationships: []
      }
      zgloszenia_nieobecnosci: {
        Row: {
          created_at: string
          data_do: string
          data_od: string
          id: string
          komentarz: string | null
          powod: string
          rozpatrzono_at: string | null
          rozpatrzyl_id: string | null
          status: string
          trening_id: number | null
          zawodnik_id: number
          zglaszajacy_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_do: string
          data_od: string
          id?: string
          komentarz?: string | null
          powod?: string
          rozpatrzono_at?: string | null
          rozpatrzyl_id?: string | null
          status?: string
          trening_id?: number | null
          zawodnik_id: number
          zglaszajacy_id: string
        }
        Update: {
          created_at?: string
          data_do?: string
          data_od?: string
          id?: string
          komentarz?: string | null
          powod?: string
          rozpatrzono_at?: string | null
          rozpatrzyl_id?: string | null
          status?: string
          trening_id?: number | null
          zawodnik_id?: number
          zglaszajacy_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zgloszenia_nieobecnosci_trening_id_fkey"
            columns: ["trening_id"]
            isOneToOne: false
            referencedRelation: "treningi"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zgloszenia_nieobecnosci_zawodnik_id_fkey"
            columns: ["zawodnik_id"]
            isOneToOne: false
            referencedRelation: "zawodnicy"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_team_invite: { Args: { p_token_hash: string }; Returns: string }
      check_rate_limit: {
        Args: {
          p_action: string
          p_identifier: string
          p_max: number
          p_window_seconds: number
        }
        Returns: Json
      }
      cleanup_inactive_accounts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_active_team_invite: {
        Args: { p_token_hash: string }
        Returns: {
          druzyna_id: string
          email: string
          id: string
          rola: string
          team_name: string
          telefon: string
          zawodnik_id: number
          zawodnik_imie: string
          zawodnik_nazwisko: string
        }[]
      }
      get_club_audit_log: {
        Args: { p_druzyna_ids: string[]; p_limit?: number }
        Returns: {
          action: string
          created_at: string
          details: Json
          entity_id: string
          entity_type: string
          id: number
          user_id: string
        }[]
      }
      get_frekwencja_zawodnikow: {
        Args: { p_druzyna_id: string }
        Returns: {
          obecni: number
          total: number
          zawodnik_id: number
        }[]
      }
      get_miesiace_druzyny: {
        Args: { p_druzyna_id: string }
        Returns: {
          miesiac: string
        }[]
      }
      get_obecnosc_view: { Args: { p_trening_id: number }; Returns: Json }
      get_statystyki_druzyny: {
        Args: {
          p_do: string
          p_druzyna_id: string
          p_miesiace?: number
          p_od: string
          p_typ?: string
        }
        Returns: Json
      }
      get_treningi_z_frekwencja: {
        Args: { p_do: string; p_druzyna_ids: string[]; p_od: string }
        Returns: {
          cykl_id: string
          data: string
          druzyna_kolor: string
          druzyna_nazwa: string
          godzina: string
          id: number
          is_home: boolean
          miejsce: string
          nieobecni: number
          notatki: string
          obecni: number
          odwolany: boolean
          powod_odwolania: string
          przeciwnik: string
          typ: string
          wynik_gosci: number
          wynik_gospodarzy: number
        }[]
      }
      get_zawodnicy_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          druzyna_id: string
        }[]
      }
      increment_demo_metric: {
        Args: { p_device: string; p_event: string }
        Returns: undefined
      }
      is_parent_of: { Args: { p_zawodnik_id: number }; Returns: boolean }
      is_player_team_coach: {
        Args: { p_zawodnik_id: number }
        Returns: boolean
      }
      is_team_admin: { Args: { team_id: string }; Returns: boolean }
      is_team_member: { Args: { team_id: string }; Returns: boolean }
      log_audit: {
        Args: {
          p_action: string
          p_details?: Json
          p_entity_id?: string
          p_entity_type?: string
        }
        Returns: undefined
      }
      parent_has_team: { Args: { p_team_id: string }; Returns: boolean }
      player_belongs_to_team: {
        Args: { p_team_id: string; p_zawodnik_id: number }
        Returns: boolean
      }
      player_in_event_team: {
        Args: { p_trening_id: number; p_zawodnik_id: number }
        Returns: boolean
      }
      reset_demo_data: { Args: Record<PropertyKey, never>; Returns: undefined }
      team_role_is_manager: { Args: { team_id: string }; Returns: boolean }
      team_role_is_member: { Args: { team_id: string }; Returns: boolean }
      transfer_team_ownership: {
        Args: { p_druzyna_id: string; p_new_owner_id: string }
        Returns: undefined
      }
      zapisz_obecnosc: {
        Args: { statusy_param: Json; trening_id_param: number }
        Returns: undefined
      }
      zapisz_obecnosc_bezpiecznie: {
        Args: { p_trening_id: number; p_wpisy: Json }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

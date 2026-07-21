import { useAlert } from '../contexts/AlertContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

export function useReviewAction() {
  const { user, blockUser } = useAuth();
  const { showAlert, showPrompt, showActionSheet } = useAlert();

  const handleReport = async (visitId?: string, reportedUserId?: string) => {
    if (!user) return;

    showPrompt(
      "Signaler",
      "Pour quelle raison souhaitez-vous signaler ce contenu ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Envoyer",
          onPress: async (reason?: string) => {
            if (!reason) return;
            try {
              const reportData: any = {
                reporter_id: user.id,
                reason: reason,
                status: 'pending'
              };
              if (visitId) reportData.reported_visit_id = visitId;
              if (reportedUserId && reportedUserId !== '00000000-0000-0000-0000-000000000000') {
                reportData.reported_user_id = reportedUserId;
              }
              await supabase.from('reports').insert(reportData);
              showAlert("Merci", "Votre signalement a été pris en compte et sera examiné par notre équipe.");
            } catch (e) {
              console.error("Error reporting:", e);
              showAlert("Erreur", "Impossible d'envoyer le signalement.");
            }
          }
        }
      ],
      "Votre raison..."
    );
  };

  const showOptions = (visitId?: string, authorId?: string | null, isAnonymous?: boolean) => {
    if (!user) return;

    // If it's my own review, no need to report/block myself.
    if (authorId === user.id && visitId) {
      showAlert("Oops", "Vous ne pouvez pas signaler votre propre avis.");
      return;
    }

    const options = ['Annuler', visitId ? "Signaler l'avis" : "Signaler l'utilisateur"];
    if (authorId && !isAnonymous) {
      options.push("Bloquer cet utilisateur");
    }

    const handleSelection = async (index: number) => {
      const selectedOption = options[index];

      if (selectedOption === "Signaler l'avis" || selectedOption === "Signaler l'utilisateur") {
        handleReport(visitId, authorId || undefined);
      } else if (selectedOption === "Bloquer cet utilisateur" && authorId) {
        showAlert(
          "Bloquer l'utilisateur",
          "Vous ne verrez plus les avis de cet utilisateur. Cette action est définitive.",
          [
            { text: "Annuler", style: "cancel" },
            {
              text: "Bloquer",
              style: "destructive",
              onPress: async () => {
                await blockUser(authorId);
              }
            }
          ]
        );
      }
    };

    const actionSheetButtons = options.map((opt, index) => {
      let style: 'default' | 'cancel' | 'destructive' = 'default';
      if (opt === "Annuler") style = "cancel";
      if (opt === "Bloquer cet utilisateur") style = "destructive";
      return {
        text: opt,
        style,
        onPress: () => handleSelection(index),
      };
    });

    showActionSheet("Oops", actionSheetButtons);
  };

  return { showOptions };
}

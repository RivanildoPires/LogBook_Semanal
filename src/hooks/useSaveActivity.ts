import { router } from 'expo-router';
import { useToast } from '@/components/ui/Toast';
import { ensureReminderPermission } from '@/services/notificationService';
import { reminderOutcome } from '@/services/reminderPlanner';
import type { ActivityInput } from '@/types/activity';
import { getErrorMessage } from '@/types/errors';
import { formatDateBR, today } from '@/utils/date';
import { reminderLabel } from '@/utils/time';

export function useSaveActivity() {
  const toast = useToast();

  return async (input: ActivityInput, save: () => Promise<void>, savedMessage: string) => {
    const wantsReminder = input.status === 'planned' && !!input.scheduledTime && input.reminderMinutes != null;
    let warning: string | null = null;
    let success = savedMessage;
    if (wantsReminder) {
      const time = input.scheduledTime as string;
      const minutes = input.reminderMinutes as number;
      const day = input.date === today() ? 'hoje' : `em ${formatDateBR(input.date)}`;
      const outcome = reminderOutcome(input.date, time, minutes, new Date());
      if (outcome.kind === 'past') {
        warning = `${savedMessage} A atividade é ${day} às ${time}, horário que já passou — o lembrete não será enviado.`;
      } else if (!(await ensureReminderPermission())) {
        warning = `${savedMessage} O lembrete não será enviado: as notificações estão bloqueadas (veja Ajustes → Lembretes).`;
      } else if (outcome.kind === 'atStart') {
        success = `${savedMessage} O aviso de ${reminderLabel(minutes).toLowerCase()} já passou; o lembrete toca ${day} às ${time}.`;
      } else {
        const when = minutes === 0 ? 'às' : `${reminderLabel(minutes).toLowerCase()} das`;
        success = `${savedMessage} Lembrete ${day}, ${when} ${time}.`;
      }
    }

    try {
      await save();
    } catch (e) {
      toast.error(getErrorMessage(e));
      return;
    }

    if (warning) toast.error(warning);
    else toast.success(success);
    router.back();
  };
}

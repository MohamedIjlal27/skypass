import type { MessageKey } from '../../../core/i18n/messages.en';
import type { AuthNotice } from '../application/auth.store';

export const noticeKey = (notice: AuthNotice): MessageKey => `notice.${notice}`;

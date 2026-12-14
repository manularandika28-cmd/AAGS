
import cron from 'node-cron';
import { processMeetingReminders } from '../services/meetingReminderService.js';

export const startMeetingReminderJob = () => {
    console.log('Meeting reminder scheduler started.');

    // Check immediately when the server starts.
    processMeetingReminders();

    // Then check every minute.
    cron.schedule(
        '* * * * *',
        () => {
            processMeetingReminders();
        },
        {
            timezone: 'Asia/Colombo',
        }
    );
};

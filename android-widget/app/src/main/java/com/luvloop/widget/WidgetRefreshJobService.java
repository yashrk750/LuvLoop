package com.luvloop.widget;

import android.app.job.JobParameters;
import android.app.job.JobService;

public final class WidgetRefreshJobService extends JobService {
    @Override public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try { WidgetUpdater.refresh(getApplicationContext()); }
            finally { jobFinished(params, false); }
        }, "luvloop-widget-scheduled-refresh").start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) { return true; }
}

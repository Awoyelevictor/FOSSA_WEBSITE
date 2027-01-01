import React from 'react';

export function PageSkeletonLoader({ label = 'Loading page…' }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="min-h-[70vh] w-full px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header skeleton */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2.5">
            <div className="skel-block h-6 w-32 rounded-full" />
            <div className="skel-block h-8 w-64 sm:w-80" />
            <div className="skel-block h-4 w-52 sm:w-96" />
          </div>
          <div className="skel-block h-10 w-32 rounded-xl" />
        </div>

        {/* Main grid matching the flashlight demo */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-5 flex items-center gap-4">
                <div className="skel-block skel-circle h-16 w-16 shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="skel-block h-5 w-3/5" />
                  <div className="skel-block h-3.5 w-2/5" />
                </div>
              </div>
              <div className="mb-5 space-y-2">
                <div className="skel-block h-3.5 w-full" />
                <div className="skel-block h-3.5 w-4/5" />
              </div>
              <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="space-y-1.5">
                  <div className="skel-block h-5 w-12" />
                  <div className="skel-block h-3 w-16" />
                </div>
                <div className="space-y-1.5">
                  <div className="skel-block h-5 w-12" />
                  <div className="skel-block h-3 w-16" />
                </div>
                <div className="space-y-1.5">
                  <div className="skel-block h-5 w-12" />
                  <div className="skel-block h-3 w-16" />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div className="skel-block h-4 w-28" />
                <div className="skel-block h-3 w-12" />
              </div>
              <div className="space-y-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="skel-block skel-circle h-10 w-10 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="skel-block h-3.5 w-3/4" />
                      <div className="skel-block h-3 w-1/3" />
                    </div>
                    <div className="skel-block h-6 w-14 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="lg:col-span-7">
            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="skel-block h-52 w-full rounded-none sm:h-64" />
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <div className="skel-block h-6 w-20 rounded-full" />
                    <div className="skel-block h-4 w-24" />
                  </div>
                  <div className="skel-block mb-3 h-7 w-4/5" />
                  <div className="skel-block mb-5 h-7 w-3/5" />
                  <div className="space-y-2.5">
                    <div className="skel-block h-4 w-full" />
                    <div className="skel-block h-4 w-full" />
                    <div className="skel-block h-4 w-2/3" />
                  </div>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-6 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="skel-block skel-circle h-9 w-9" />
                    <div className="space-y-1.5">
                      <div className="skel-block h-3.5 w-24" />
                      <div className="skel-block h-3 w-16" />
                    </div>
                  </div>
                  <div className="skel-block h-9 w-28 rounded-xl" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

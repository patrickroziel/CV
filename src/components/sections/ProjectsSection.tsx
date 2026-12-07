"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import { useState } from "react";
import Link from "@/components/i18n/EditionLink";
import { ArrowRight, Plus } from "lucide-react";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { EditGate } from "@/components/shared/EditGate";
import { EditableSectionHeading } from "@/components/shared/EditableSectionHeading";
import { DEFAULT_SECTION_LABELS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ProjectForm,
  type ProjectFormValues,
} from "@/components/projects/ProjectForm";
import { ProjectCard } from "@/components/projects/ProjectCard";
import type { Project } from "@/lib/types";

export function ProjectsSection() {
  const ui = useEditionCopy();
  const { data, addProject, updateProject, updateSectionLabels, t } =
    usePortfolio();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const preview = data.projects.slice(0, 3);

  return (
    <section id="projects" className="relative z-10 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <EditableSectionHeading
          eyebrow={
            data.sectionLabels?.projectsEyebrow ??
            DEFAULT_SECTION_LABELS.projectsEyebrow
          }
          onEyebrowChange={(projectsEyebrow) =>
            updateSectionLabels({ projectsEyebrow })
          }
          title={ui(t("sections.projectsTitle"))}
          descriptionFallback={t("sections.projectsDesc")}
          action={
            <div className="flex flex-wrap gap-2">
              <EditGate>
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  {t("actions.add")}
                </Button>
              </EditGate>
              <Button variant="secondary" asChild>
                <Link href="/projets">
                  {t("actions.seeAll")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          }
        />

        {preview.length === 0 ? (
          <p className="py-12 text-center text-zinc-400">{ui("Aucun projet.")}</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {preview.map((project, i) => (
              <ProjectCard
                key={project.id}
                project={project}
                index={i}
                onEdit={setEditing}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent size="form" className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{ui("Nouveau projet")}</DialogTitle>
          </DialogHeader>
          <ProjectForm
            onSubmit={(values: ProjectFormValues) => {
              addProject(values);
              setCreateOpen(false);
            }}
            onCancel={() => setCreateOpen(false)}
            submitLabel="Ajouter"
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent size="form" className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{ui("Modifier le projet")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <ProjectForm
              initial={editing}
              onSubmit={(values) => {
                updateProject(editing.id, values);
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

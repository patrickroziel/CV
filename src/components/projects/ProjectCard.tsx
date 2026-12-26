"use client";
import { useEditionCopy } from "@/components/i18n/useEditionCopy";

import Link from "@/components/i18n/EditionLink";
import { openCardSurface } from "@/components/shared/openCardSurface";
import { motion } from "framer-motion";
import {
  ExternalLink,
  Video,
} from "lucide-react";
import type { Project } from "@/lib/types";
import { GlassCard } from "@/components/glass/GlassCard";
import { SkillTag } from "@/components/skills/SkillTag";
import { EditIconActions } from "@/components/shared/EditIconActions";
import { usePortfolio } from "@/components/providers/PortfolioProvider";
import { ProjectMedia } from "@/components/projects/ProjectMedia";
import { stripHtml } from "@/lib/sanitize-html";
import { PostActions } from "@/components/medias/PostActions";

type ProjectCardProps = {
  project: Project;
  index?: number;
  onEdit?: (p: Project) => void;
};

function mediaBadge(project: Project): { label: string; show: boolean } {
  if (project.mediaType === "youtube") return { label: "YouTube", show: true };
  if (project.mediaType === "x") return { label: "X", show: true };
  return { label: "", show: false };
}

export function ProjectCard({ project, index = 0, onEdit }: ProjectCardProps) {
  const ui = useEditionCopy();
  const { editMode, removeProject, l } = usePortfolio();
  const badge = mediaBadge(project);

  return (
    <motion.div
      initial={false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.4, delay: index * 0.06 }}
      whileHover={{ y: -4 }}
      className="h-full cursor-pointer" onClick={openCardSurface}
    >
      <GlassCard
        glow
        className="group relative flex h-full flex-col overflow-hidden"
        data-work-tags={project.tags.map((tag) => tag.trim().toLocaleLowerCase("fr")).filter(Boolean).join("|")}
      >
        <Link href={`/projets/${project.id}`} data-card-primary className="block">
          <div className="relative aspect-video overflow-hidden">
            <ProjectMedia project={project} />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            {badge.show && (
              <span className="glass-chip pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium text-teal-100">
                {project.mediaType === "x" ? (
                  <span className="text-[11px] leading-none">{ui("𝕏")}</span>
                ) : (
                  <Video className="h-3 w-3" />
                )}
                {ui(badge.label)}
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col p-5">
            <h3 className="text-lg font-semibold text-zinc-50 group-hover:text-teal-200">
              {l(project.title)}
            </h3>
            <p className="mt-2 line-clamp-2 text-sm text-zinc-400">
              {stripHtml(l(project.description)) || l(project.description)}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {project.tags.slice(0, 4).map((tag) => (
                <SkillTag
                  key={tag}
                  label={ui(tag)}
                  variant="secondary"
                  stopPropagation
                />
              ))}
            </div>
          </div>
        </Link>
        <div className="border-t border-white/10 px-5 py-3 pr-14">
          <PostActions
            postId={project.id}
            title={ui(l(project.title))}
            summary={ui(stripHtml(l(project.description)))}
            sharePath="/projets"
            shareOnly
          />
        </div>
        {project.link && (
          <a
            href={project.link}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-4 right-4 z-[1] flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-zinc-300 opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:text-teal-200"
            onClick={(e) => e.stopPropagation()}
            aria-label={ui("Lien externe")}
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
        {editMode && (
          <div className="absolute right-2 top-2 z-10">
            <EditIconActions
              editLabel="Modifier le projet"
              deleteLabel="Supprimer le projet"
              onEdit={onEdit ? () => onEdit(project) : undefined}
              onDelete={() => {
                if (confirm("Supprimer ce projet ?")) removeProject(project.id);
              }}
            />
          </div>
        )}
      </GlassCard>
    </motion.div>
  );
}

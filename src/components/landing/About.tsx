"use client";
import { motion } from "framer-motion";

interface AboutContent {
  title?: string;
  text?: string;
}

/** Section "À propos" - éditée par le super admin. Masquée si aucun contenu n'a été saisi. */
export default function About({ about }: { about?: AboutContent }) {
  if (!about?.title && !about?.text) return null;
  return (
    <section className="py-20 bg-white">
      <div className="landing-container max-w-3xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          {about.title && (
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">{about.title}</h2>
          )}
          {about.text && (
            <p className="text-lg text-gray-600 leading-relaxed whitespace-pre-wrap">{about.text}</p>
          )}
        </motion.div>
      </div>
    </section>
  );
}

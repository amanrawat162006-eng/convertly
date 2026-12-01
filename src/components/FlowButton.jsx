import { motion, useReducedMotion } from 'motion/react';

export default function FlowButton({ children, icon = '→', className = '', ...props }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.button
      className={'flow-button ' + className}
      whileHover={reduceMotion ? undefined : { y: -1 }}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      {...props}
    >
      <span className="flow-button__label">{children}</span>
      <motion.span
        className="flow-button__icon"
        aria-hidden="true"
        animate={{ x: 0 }}
        whileHover={reduceMotion ? undefined : { x: 3 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        {icon}
      </motion.span>
    </motion.button>
  );
}

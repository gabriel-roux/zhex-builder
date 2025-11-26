/* eslint-disable prettier/prettier */

import { Injectable, Logger } from '@nestjs/common';

export type BuilderEvent = 
  | 'build.start'
  | 'build.prepare'
  | 'build.phase.1.start'
  | 'build.phase.2.start'
  | 'build.phase.3.start'
  | 'build.phase.4.start'
  | 'build.phase.5.start'
  | 'build.phase.6.start'
  | 'build.phase.7.completed'
  | 'build.completed'
  | 'build.logAnalysis.completed'
  | 'build.autofix.completed'
  | 'preview.started'
  | 'preview.stopped';

export interface BuilderEventPayload {
  projectId: string;
  [key: string]: any;
}

export type EventListener = (payload: BuilderEventPayload) => Promise<void> | void;

@Injectable()
export class EventDispatcher {
  private readonly logger = new Logger(EventDispatcher.name);
  private readonly listeners: Map<BuilderEvent, EventListener[]> = new Map();

  /**
   * Registra um listener para um evento
   */
  on(event: BuilderEvent, listener: EventListener): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(listener);
    this.logger.debug(`Listener registered for event: ${event}`);
  }

  /**
   * Remove um listener de um evento
   */
  off(event: BuilderEvent, listener: EventListener): void {
    const listeners = this.listeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(listener);
      if (index > -1) {
        listeners.splice(index, 1);
        this.logger.debug(`Listener removed for event: ${event}`);
      }
    }
  }

  /**
   * Dispara um evento para todos os listeners registrados
   */
  async dispatch(event: BuilderEvent, payload: BuilderEventPayload): Promise<void> {
    this.logger.log(`📢 Event dispatched: ${event} for project: ${payload.projectId}`);
    
    const listeners = this.listeners.get(event) || [];
    
    if (listeners.length === 0) {
      this.logger.warn(`No listeners registered for event: ${event}`);
      return;
    }

    // Executar todos os listeners em paralelo
    const promises = listeners.map(async (listener, index) => {
      try {
        await listener(payload);
      } catch (error: any) {
        this.logger.error(
          `Error in listener ${index} for event ${event}: ${error.message}`,
          error.stack,
        );
      }
    });

    await Promise.allSettled(promises);
  }

  /**
   * Remove todos os listeners de um evento
   */
  removeAllListeners(event?: BuilderEvent): void {
    if (event) {
      this.listeners.delete(event);
      this.logger.debug(`All listeners removed for event: ${event}`);
    } else {
      this.listeners.clear();
      this.logger.debug('All listeners removed');
    }
  }

  /**
   * Retorna o número de listeners para um evento
   */
  listenerCount(event: BuilderEvent): number {
    return this.listeners.get(event)?.length || 0;
  }
}


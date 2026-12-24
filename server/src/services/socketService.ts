import { Server as HttpServer } from 'node:http';
import { Server as SocketServer, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/jwt.js';
import { env } from '../config/env.js';
import { AuthPayload } from '../types/index.js';
import { Project, Ticket, User } from '../models/index.js';

let io: SocketServer | null = null;

interface AuthedSocket extends Socket {
  user?: AuthPayload;
}

export const initSocketServer = (httpServer: HttpServer): SocketServer => {
  io = new SocketServer(httpServer, {
    cors: {
      origin: env.corsOriginList,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket: AuthedSocket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '') ?? '');
      if (!token) return next(new Error('Authentication token required'));
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.userId).select('isActive institutionId departmentId role email');
      if (!user || !user.isActive) return next(new Error('User inactive'));
      socket.user = {
        userId: user._id.toString(),
        institutionId: user.institutionId.toString(),
        departmentId: user.departmentId?.toString(),
        role: user.role,
        email: user.email,
      };
      next();
    } catch {
      next(new Error('Invalid socket authentication token'));
    }
  });

  io.on('connection', (socket: AuthedSocket) => {
    const user = socket.user;
    if (!user) return socket.disconnect(true);

    // Join authorized base rooms
    socket.join(`user:${user.userId}`);
    socket.join(`institution:${user.institutionId}`);
    if (user.departmentId) {
      socket.join(`department:${user.departmentId}`);
    }
    if (['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN'].includes(user.role)) {
      socket.join(`admin:${user.institutionId}`);
    }

    socket.on('join:project', async (projectId: string) => {
      if (!projectId) return;
      const project = await Project.findOne({ _id: projectId, institutionId: user.institutionId });
      if (!project) return;
      const isMember =
        project.ownerId.toString() === user.userId ||
        project.members.some((m) => m.userId.toString() === user.userId) ||
        project.visibility === 'PUBLIC' ||
        ['ADMIN', 'SUPER_ADMIN'].includes(user.role);
      if (isMember) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on('join:ticket', async (ticketId: string) => {
      if (!ticketId) return;
      const ticket = await Ticket.findOne({ _id: ticketId, institutionId: user.institutionId });
      if (!ticket) return;
      const allowed =
        ticket.reporterId.toString() === user.userId ||
        ticket.assignedTo?.toString() === user.userId ||
        ['ADMIN', 'SUPER_ADMIN', 'DEPARTMENT_ADMIN', 'FACULTY'].includes(user.role);
      if (allowed) {
        socket.join(`ticket:${ticketId}`);
      }
    });

    socket.on('leave:room', (room: string) => {
      if (room.startsWith('project:') || room.startsWith('ticket:')) {
        socket.leave(room);
      }
    });
  });

  return io;
};

export const getIO = (): SocketServer | null => io;

export const emitToUser = (userId: string, event: string, payload: unknown) => {
  io?.to(`user:${userId}`).emit(event, payload);
};

export const emitToInstitution = (institutionId: string, event: string, payload: unknown) => {
  io?.to(`institution:${institutionId}`).emit(event, payload);
};

export const emitToRoom = (room: string, event: string, payload: unknown) => {
  io?.to(room).emit(event, payload);
};

import { guestTasks, toggleGuestTask, addGuestTask } from "@/lib/guest-storage";
import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, MessageSquareText, CheckSquare, Circle, CheckCircle2 } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Task } from "@shared/schema";
import { PageHeader } from "@/components/page-header";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

function taskFailureDetails(error: Error): string {
  const code = /^([45]\d\d):/.exec(error.message)?.[1];
  if (code === "401") return "Your session ended. Sign in and try again. (HTTP 401)";
  if (code) return `Try again. (HTTP ${code})`;
  return "Check your connection and try again.";
}

export function TasksPage() {
  usePageMeta("Tasks", "Track your wellness tasks and to-dos across all life dimensions.");
  const { user,hasKnownSession } = useAuth();
  const [localTasks,setLocalTasks]=useState(()=>!user && hasKnownSession ? guestTasks():[]);
  const { toast } = useToast();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const selectedTask = new URLSearchParams(useSearch()).get("selected");
  const selectedCard = useRef<HTMLDivElement>(null);
  const didFocus = useRef<string | null>(null);
  const { data: tasks, isPending, isError, fetchStatus, error, refetch } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    enabled: Boolean(user),
  });
  const hasSelection = Boolean(selectedTask && tasks?.some(task => task.id === selectedTask));

  useEffect(() => {
    if (!hasSelection || !selectedTask || didFocus.current === selectedTask) return;
    didFocus.current = selectedTask;
    selectedCard.current?.focus();
  }, [hasSelection, selectedTask]);

  const createTask = useMutation({
    mutationFn: async (title: string) => apiRequest("POST", "/api/tasks", { title, expectedOwner: user?.id }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setCreating(false);
      setTitle("");
      toast({ title: "Task saved" });
    },
    onError: error => toast({ title: "Couldn’t save your task", description: taskFailureDetails(error), variant: "destructive" }),
  });

  const toggleTask = useMutation({
    mutationFn: async (task: Task) => {
      return apiRequest("PATCH", `/api/tasks/${task.id}`, {
        isCompleted: !task.isCompleted,
        status: task.isCompleted ? "todo" : "done",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: error => toast({ title: "Couldn’t update your task", description: taskFailureDetails(error), variant: "destructive" }),
  });

  const todoTasks = tasks?.filter((t) => !t.isCompleted) || [];
  const doneTasks = tasks?.filter((t) => t.isCompleted) || [];

  return (
    <div className="bg-background">
      <PageHeader title="Tasks" rightContent={hasKnownSession && !creating ? (
        <Button type="button" size="sm" onClick={() => setCreating(true)}>Add task</Button>
      ) : undefined} />
      <div className="max-w-4xl mx-auto px-4 py-4 space-y-6">
        {creating && (
          <form className="space-y-2 rounded-lg border bg-card p-4" onSubmit={event => {
            event.preventDefault();
            if(!title.trim() || createTask.isPending || !hasKnownSession) return;
            if(user) createTask.mutate(title.trim());
            else try {
              addGuestTask(title.trim(),"tasks");
              setLocalTasks(guestTasks()); setTitle("");setCreating(false);
            } catch {toast({title:"Couldn’t save this task on your device",variant:"destructive"});}
          }}>
            <label htmlFor="task-title" className="text-sm font-medium">Task name</label>
            <Input id="task-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={200} autoFocus required />
            <div className="flex gap-2">
              <Button type="submit" disabled={!title.trim() || createTask.isPending}>Save task</Button>
              <Button type="button" variant="ghost" onClick={() => setCreating(false)} disabled={createTask.isPending}>Cancel</Button>
            </div>
          </form>
        )}
        {Boolean(user && tasks && selectedTask && !hasSelection) && (
          <p role="status" className="rounded-lg border p-3 text-sm text-muted-foreground">
            That task isn’t available in your account.
          </p>
        )}

        {!user ? (
          <section className="dw-local" aria-label="Guest tasks">
            <p>Guest tasks stay on this device. Sign out here to return to them.</p>
            {localTasks.map(task=><label key={task.id}>
              <input type="checkbox" checked={task.isCompleted} onChange={()=>{
                try { setLocalTasks(toggleGuestTask(task.id)); }
                catch {toast({title:"Couldn’t save your changes",variant:"destructive"});}
              }}/>{task.title}
            </label>)}
            <Link href="/login">Sign in to see account tasks</Link>
          </section>
        ) : isPending && fetchStatus === "paused" ? (
          <p role="status" className="rounded-lg border p-4 text-sm">Your saved tasks will load when you reconnect.</p>
        ) : isPending ? (
          <div className="space-y-3" role="status" aria-label="Loading tasks">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-card rounded-lg animate-pulse" />
            ))}
          </div>
        ) : isError && !tasks ? (
          <div role="status" className="space-y-2 rounded-lg border p-4">
            <p className="text-sm">Couldn’t open your saved tasks.</p>
            <p className="text-sm text-muted-foreground">{taskFailureDetails(error)}</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>Try again</Button>
          </div>
        ) : tasks && tasks.length > 0 ? (
          <div className="space-y-6">
            {todoTasks.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-display font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                  To Do ({todoTasks.length})
                </h2>
                <div className="space-y-2">
                  {todoTasks.map((task) => (
                    <Card
                      key={task.id}
                      className="scroll-mt-20 focus:ring-2 focus:ring-ring"
                      ref={task.id === selectedTask ? selectedCard : undefined}
                      tabIndex={task.id === selectedTask ? -1 : undefined}
                      aria-label={task.id === selectedTask ? `Selected task, ${task.title}` : undefined}
                      data-testid={`card-task-${task.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => toggleTask.mutate(task)}
                            className="min-h-11 min-w-11 flex-shrink-0"
                            aria-label={`Complete ${task.title}`}
                            disabled={toggleTask.isPending}
                            data-testid={`button-toggle-task-${task.id}`}
                          >
                            <Circle className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors" />
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground">{task.title}</p>
                            {task.description && (
                              <p className="text-sm text-muted-foreground truncate">{task.description}</p>
                            )}
                          </div>
                          {task.dueDate && (
                            <span className="text-xs text-muted-foreground">{task.dueDate}</span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {doneTasks.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-display font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                  Done ({doneTasks.length})
                </h2>
                <div className="space-y-2">
                  {doneTasks.map((task) => (
                    <Card
                      key={task.id}
                      className="scroll-mt-20 opacity-70 focus:ring-2 focus:ring-ring"
                      ref={task.id === selectedTask ? selectedCard : undefined}
                      tabIndex={task.id === selectedTask ? -1 : undefined}
                      aria-label={task.id === selectedTask ? `Selected task, ${task.title}` : undefined}
                      data-testid={`card-task-${task.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => toggleTask.mutate(task)}
                            className="min-h-11 min-w-11 flex-shrink-0"
                            aria-label={`Reopen ${task.title}`}
                            disabled={toggleTask.isPending}
                            data-testid={`button-toggle-task-${task.id}`}
                          >
                            <CheckCircle2 className="h-5 w-5 text-primary" />
                          </button>
                          <p className="font-medium line-through text-muted-foreground">{task.title}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <div className="max-w-md mx-auto space-y-4">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mx-auto">
                <CheckSquare className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-lg text-foreground">No tasks yet</h3>
                <p className="text-muted-foreground font-body mt-1">
                  Tasks help you break down your goals into actionable steps. Create one or ask AI to help plan your day.
                </p>
              </div>
              <div className="flex gap-2 justify-center">
                <Button className="gap-2" onClick={() => setCreating(true)} data-testid="button-create-first-task">
                  <Plus className="h-4 w-4" />
                  Create Task
                </Button>
                <Button asChild variant="outline" className="gap-2" data-testid="button-ask-ai-tasks">
                  <Link href="/talk?context=tasks">
                    <MessageSquareText className="h-4 w-4" />
                    Plan tasks with DW
                  </Link>
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
